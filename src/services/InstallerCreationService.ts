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
import { Injectable } from "@aczwink/acts-util-node";

interface InstallerDependencies
{
    commands: string[];
    rootDiskSize: number;
}

@Injectable
export class InstallerCreationService
{
    public CreateInstaller()
    {
        const dep: InstallerDependencies = {
            commands: [
                "fdisk -l"
            ],
            rootDiskSize: 123 //TODO: read from profile
        }

        const pythonScript = this.CreatePythonProgram(dep);

        console.log(pythonScript);
    }

    /**
     * By https://wiki.archlinux.org/title/Installation_guide
     */
    private CreatePythonProgram(dependencies: InstallerDependencies)
    {
        const runners = dependencies.commands.map(x => 'run("' + x + '")');
        const runs = runners.join("\n");

        return `
#!/usr/bin/env python3
import json
import subprocess
import shlex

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

def run(command: str | list[str]) -> None:
    if isinstance(command, str):
        print(f"+ {command}", flush=True)
        subprocess.run(command, shell=True, check=True)
    else:
        print(f"+ {shlex.join(command)}", flush=True)
        subprocess.run(command, check=True)


run("loadkeys de") #select german keyboard layout
run("timedatectl set-ntp true") #enable setting system clock via internet

disk = find_disk_by_size(${dependencies.rootDiskSize})
partition_disk(disk)
efiPartition = disk + "1"
rootPartition = disk + "2"

run(["mkfs.fat", "-F", "32", efiPartition]) #only needs to be done once ever for the parition!
run(["mkfs.ext4", rootPartition])

run(["mount", rootPartition, "/mnt"])
run(["mount", "--mkdir", efiPartition, "/mnt/boot"])

run("reflector --fastest 25 --protocol https --age 24 --sort rate --save /etc/pacman.d/mirrorlist")

run("pacstrap -K /mnt base linux linux-firmware")

run("genfstab -U /mnt >> /mnt/etc/fstab")

${runs}
`;
    }
}