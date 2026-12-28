/**
 * LxForm
 * Copyright (C) 2026 Amir Czwink (amir130@hotmail.de)
 * 
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 * 
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 * 
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 * */
import yaml from "yaml";
import { Injectable } from "@aczwink/acts-util-node";
import { StateService } from "./StateService";
import { SerializedTargetStateDefinitions } from "../SerializedTargetStateDefinitions";

interface InstallerConfiguration
{
    hostName: string;
    installationUser: SerializedTargetStateDefinitions.Newest_User;
    installFirmware: boolean;
    rootDiskEncryptionSecret: string;
    rootDiskSize: number;
    targetStateYAML: string;
    timeZone: string;
}

interface CommandsInstallerStep
{
    commands: string[];
}

interface ScriptCodeInstallerStep
{
    scriptCode: string;
}

type InstallerStep = CommandsInstallerStep | ScriptCodeInstallerStep;

/**
 * By https://wiki.archlinux.org/title/Installation_guide
 * and https://wiki.archlinux.org/title/Dm-crypt/Encrypting_an_entire_system#LUKS_on_a_partition
 */
@Injectable
export class ArchLinuxInstallerCreationService
{
    constructor(private stateService: StateService)
    {
    }

    public CreateInstaller()
    {
        const profile = this.stateService.machineProfile;
        const rootDisk = profile.disks.find(x => x.rootDisk === true);
        const user = this.stateService.targetState.users?.find(x => x.systemGroups?.Contains("wheel"))!;


        const config: InstallerConfiguration = {
            hostName: profile.hostName,
            installationUser: user,
            installFirmware: profile.type !== "virtual",
            rootDiskEncryptionSecret: profile.rootDiskEncryptionSecret,
            rootDiskSize: rootDisk!.selector.size,
            targetStateYAML: yaml.stringify(this.stateService.targetState),
            timeZone: profile.timeZone,
        };

        const pythonScript = this.CreatePythonProgram(config).trim();

        console.log(pythonScript);
    }

    //Private methods
    private CreateChangeRootProgram(config: InstallerConfiguration)
    {
        const installerSteps: InstallerStep[] = [
            {
                commands: [
                    `ln -sf /usr/share/zoneinfo/${config.timeZone} /etc/localtime`, //set timezone
                    "hwclock --systohc", //clock setup
                    //set locale
                    "echo 'de_DE.UTF-8 UTF-8' > /etc/locale.gen",
                    "locale-gen",
                    "echo 'LANG=de_DE.UTF8' > /etc/locale.conf",
                    "echo 'KEYMAP=de' > /etc/vconsole.conf",
                    `echo ${config.hostName} > /etc/hostname`,
                ]
            },
            {
                scriptCode: "configure_mkinitcpio();"
            },
            {
                commands: [
                    'mkinitcpio -p linux', //regenerate initramfs
                ]
            },
            ...this.CreateUKISteps(),
            {
                commands: [
                    //network access
                    'pacman -S --noconfirm networkmanager',
                    'systemctl enable NetworkManager.service',
                    //create user
                    `useradd -m -u ${config.installationUser.uid} ${config.installationUser.name}`,
                    `usermod -a -G wheel ${config.installationUser.name}`, //make user a system administrator
                ]
            },
            {
                scriptCode: `
                execFileSync("chpasswd", [], {
                    input: "${config.installationUser.name}:" + userPassword + "\\\\n",
                    stdio: ["pipe", "inherit", "inherit"],
                });
                `
            },
            {
                commands: [
                    //enable sudo
                    'pacman -S --noconfirm sudo',
                    "echo '%wheel ALL=(ALL:ALL) ALL' > /etc/sudoers.d/10-lxform",
                ]
            },
            {
                commands: [
                    'pacman -S --noconfirm npm',
                    'npm i -g lxform-cli',
                ]
            }
        ];

        const stepsCode = installerSteps.map(this.GenerateInstallerStepCode.bind(this)).join("\n");

        return `
#!/usr/bin/env node
import fs from 'node:fs';
import { execSync, execFileSync, spawnSync } from "node:child_process";

function configure_kernel_cmdline(luksDevice, mapperName)
{    
    const uuid = execFileSync("cryptsetup", ["luksUUID", luksDevice], { encoding: "utf8" }).trim();
    
    if (!/^[0-9a-f-]{36}$/i.test(uuid))
        throw new Error('Invalid LUKS UUID:' + uuid);
    
    const cmdline = 'rd.luks.name=' + uuid + '=' + mapperName + " " + "root=/dev/mapper/" + mapperName + " rw";

    fs.mkdirSync("/etc/cmdline.d", { recursive: true });
    fs.writeFileSync("/etc/cmdline.d/lxform.conf", cmdline, { mode: 0o644 });
}

function configure_grub(luksDevice, mapperName)
{
    const grubPath = "/etc/default/grub";
    
    const uuid = execFileSync("cryptsetup", ["luksUUID", luksDevice], { encoding: "utf8" }).trim();
    
    if (!/^[0-9a-f-]{36}$/i.test(uuid))
        throw new Error('Invalid LUKS UUID:' + uuid);
    
    const parameter = 'rd.luks.name=' + uuid + '=' + mapperName;
  
    let config = fs.readFileSync(grubPath, "utf8");
  
    const regex = /^GRUB_CMDLINE_LINUX_DEFAULT="([^"]*)"/m;
    const match = config.match(regex);
    const parameters = match[1] + " " + parameter;
  
    if (!match)
        throw new Error("GRUB_CMDLINE_LINUX_DEFAULT not found");
    
    config = config.replace(regex, 'GRUB_CMDLINE_LINUX_DEFAULT="' + parameters + '"');
    
    fs.writeFileSync(grubPath, config);
}

function configure_uki_preset()
{
    const presetPath = '/etc/mkinitcpio.d/linux.preset';
    let content = fs.readFileSync(presetPath, 'utf8');

    const replacements = {
        default_image: '#default_image="/boot/initramfs-linux.img"',
        default_options: 'default_options="--splash /usr/share/systemd/bootctl/splash-arch.bmp"',
        default_uki: 'default_uki="/efi/EFI/Linux/arch-linux.efi"',
        fallback_image: '#fallback_image="/boot/initramfs-linux-fallback.img"',
        fallback_options: 'fallback_options="-S autodetect"',
        fallback_uki: 'fallback_uki="/efi/EFI/Linux/arch-linux-fallback.efi"',
    };

    for (const [key, replacement] of Object.entries(replacements))
    {
        const pattern = new RegExp("^[ \\t]*#?[ \\t]*" + key + "=.*$", 'gm');
        const matches = content.match(pattern);

        if (matches?.length !== 1) {
            throw new Error("Expected exactly one '" + key + "' setting, found " + matches?.length);
        }

        content = content.replace(pattern, replacement);
    }

    fs.writeFileSync(presetPath, content);
}

function configure_mkinitcpio()
{
    const path = '/etc/mkinitcpio.conf';
    const config = fs.readFileSync(path, 'utf8');

    const updated = config.replace(
        /^HOOKS=\((.*)\)$/m,
        (_, hooks) => {
            if (hooks.trim() !== '(base systemd autodetect microcode modconf kms keyboard sd-vconsole block filesystems fsck)')
                throw new Error("Unexpected hooks: " + hooks);
        
            return 'HOOKS=(base systemd autodetect microcode modconf kms keyboard sd-vconsole block sd-encrypt filesystems fsck)';
        }
    );

    if (updated === config)
        throw new Error('HOOKS not replaced');

    fs.writeFileSync(path, updated);
}

function run(command) {
    console.log("+", Array.isArray(command) ? command.join(" ") : command);
 
    if (typeof command === "string") {
        execSync(command, { stdio: "inherit" });
    } else {
        execFileSync(command[0], command.slice(1), { stdio: "inherit" });
    }
}
    
const rootDisk = process.argv[2];
const luksDevice = process.argv[3];
const chroot_secrets = JSON.parse( fs.readFileSync(0, "utf8") );
const secrets = chroot_secrets.secrets;
const userPassword = chroot_secrets.userPassword;

${stepsCode}
`;
    }

    private CreateGRUBBootLoaderSteps(): InstallerStep[]
    {
        return [
            {
                commands: [
                    /*
                    #bootloader mbr
                    #pacman -S --noconfirm grub-bios
                    #grub-install $bootloaderDev
                    */
                    //bootloader efi
                    'pacman -S --noconfirm grub efibootmgr',
                    'grub-install --target=x86_64-efi --efi-directory=/efi --bootloader-id=arch_grub',
                ]
            },
            {
                scriptCode: 'configure_grub(luksDevice, "root");'
            },
            {
                commands: [
                    'grub-mkconfig -o /boot/grub/grub.cfg',
                ]
            }
        ];
    }

    private CreatePythonProgram(config: InstallerConfiguration)
    {
        const chrootProg = this.CreateChangeRootProgram(config).trim();

        const strapPackages = ["base", "linux"];
        if(config.installFirmware)
            strapPackages.push("linux-firmware");
        strapPackages.push("nodejs"); //required for installer

        const strapPackagesLine = strapPackages.join(" ");

        return `
#!/usr/bin/env python3
from pathlib import Path
import json
import subprocess
import shlex

chrootProg = """${chrootProg}""";
targetStateDef = """${config.targetStateYAML}""";

def find_disk_by_size(size: int) -> str:
    """Find exactly one whole disk matching the given size in bytes."""
    result = run_buf(["lsblk", "--json", "--bytes", "--nodeps", "--output", "PATH,SIZE,TYPE"])

    devices = json.loads(result.stdout)["blockdevices"]

    matches = [
        device["path"]
        for device in devices
        if device["type"] == "disk"
        and int(device["size"]) == size
    ]

    if len(matches) != 1:
        raise RuntimeError(
            f"Expected exactly one disk of {size} bytes, "
            f"found {len(matches)}: {matches}"
        )

    return matches[0]

def load_secrets(encrypted_path: Path) -> dict:
    result = subprocess.run(
        [
            "gpg",
            "--quiet",
            "--no-symkey-cache",
            "--decrypt",
            str(encrypted_path),
        ],
        stdout=subprocess.PIPE,
        check=True,
    )

    secrets = json.loads(result.stdout)

    if not isinstance(secrets, dict):
        raise ValueError("Expected a JSON object")

    return secrets

def partition_disk(disk: str) -> None:
    partition_layout = """\
label: gpt
unit: sectors

size=512MiB, type=uefi
type=linux
"""

    subprocess.run(
        ["sfdisk", "--wipe", "always", "--wipe-partitions", "always", disk],
        input=partition_layout,
        text=True,
        check=True,
    )

    # Inform the kernel about the new partition table
    run(["udevadm", "settle"])

from getpass import getpass

def prompt_password():
    password = getpass("Password for your user ${config.installationUser.name}: ");
    confirmation = getpass("Confirm password: ");
    
    if not password:
        raise Error("Password cannot be empty.")
        
    if password != confirmation:
        raise Error("Passwords do not match. Please try again.")
        
    return password

def run(command: str | list[str]) -> None:
    if isinstance(command, str):
        print(f"+ {command}", flush=True)
        subprocess.run(command, shell=True, check=True)
    else:
        print(f"+ {shlex.join(command)}", flush=True)
        subprocess.run(command, check=True)

def run_buf(command: str | list[str]) -> None:
    if isinstance(command, str):
        print(f"+ {command}", flush=True)
        result = subprocess.run(command, shell=True, check=True, capture_output=True, text=True)
    else:
        print(f"+ {shlex.join(command)}", flush=True)
        result = subprocess.run(command, check=True, capture_output=True, text=True)
    print(result.stdout)
    print(result.stderr)
    return result

def run_stdin(command: list[str], input) -> None:
    print(f"+ {shlex.join(command)}", flush=True)
    subprocess.run(command, input=input.encode("utf-8"), check=True)


run("loadkeys de") #select german keyboard layout

#all prompts now
secrets_path = Path(__file__).resolve().parent / "secrets.json.gpg";
secrets = load_secrets(secrets_path);
user_password = prompt_password();
chroot_secrets = {
    "secrets": secrets,
    "userPassword": user_password,
}

run("timedatectl set-ntp true") #enable setting system clock via internet

disk = find_disk_by_size(${config.rootDiskSize})
partition_disk(disk)
efiPartition = disk + "1"
rootPartition = disk + "2"

run(["mkfs.fat", "-F", "32", efiPartition]) #only needs to be done once ever for the parition!

encryptionPassword = secrets["${config.rootDiskEncryptionSecret}"]
run_stdin(["cryptsetup", "-v", "luksFormat", "--batch-mode", "--key-file", "-", rootPartition], encryptionPassword)
run_stdin(["cryptsetup", "open", "--key-file", "-", rootPartition, "root"], encryptionPassword)
run(["mkfs.ext4", "-F", "/dev/mapper/root"])

run(["mount", "/dev/mapper/root", "/mnt"])
run(["mount", "--mkdir", efiPartition, "/mnt/efi"])

#run("reflector --fastest 25 --protocol https --age 24 --sort rate --save /etc/pacman.d/mirrorlist") #TODO REENABLE ME!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!

run("pacstrap -K /mnt ${strapPackagesLine}")

run("genfstab -U /mnt >> /mnt/etc/fstab")

with open("/mnt/lxform-installer.js", "w", encoding="utf-8") as f:
    f.write(chrootProg)
run("chmod +x /mnt/lxform-installer.js")
run_stdin(["arch-chroot", "-S", "/mnt", "/lxform-installer.js", disk, rootPartition], json.dumps(chroot_secrets)) #switch from root on installation disk to root on root partition
run("rm /mnt/lxform-installer.js")

with open("/mnt/home/${config.installationUser.name}/target-state.yaml", "w", encoding="utf-8") as f:
    f.write(targetStateDef)

run("umount -R /mnt")
run("cryptsetup close root")
run("reboot")
`;
    }

    private CreateUKISteps(): InstallerStep[]
    {
        return [
            {
                scriptCode: 'configure_kernel_cmdline(luksDevice, "root");'
            },
            {
                scriptCode: 'configure_uki_preset();'
            },
            {
                commands: [
                    'mkinitcpio -p linux', //regenerate initramfs
                ]
            },
            {
                commands: [
                    'pacman -S --noconfirm efibootmgr',
                ]
            },
            {
                scriptCode: `run("efibootmgr --create --disk " + rootDisk + " --part 1 --label 'Arch Linux' --loader '/EFI/Linux/arch-linux.efi' --unicode");`
            }
        ];
    }

    private GenerateInstallerStepCode(step: InstallerStep): string
    {
        if("commands" in step)
        {
            const runners = step.commands.map(x => 'run("' + x + '")');
            return runners.join("\n");
        }

        return step.scriptCode;
    }
}