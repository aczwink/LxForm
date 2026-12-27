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
import { spawn } from "node:child_process";
import { existsSync, renameSync, writeFileSync } from "node:fs";
import path from "path";
import { Dictionary, ObjectExtensions } from "@aczwink/acts-util-core";
import { Injectable } from "@aczwink/acts-util-node";
import { password } from "@inquirer/prompts";

@Injectable
export class SecretsService
{
    constructor()
    {
        this.unlocked = false;
        this.storePassphrase = null;
        this.secrets = {};
    }

    public async List(configPath: string)
    {
        await this.EnsureSecretsStoreIsLoaded(configPath);

        if(!ObjectExtensions.Values(this.secrets).Any())
        {
            console.log("No secrets in store.");
            return;
        }

        for (const key in this.secrets)
        {
            console.log(key);
        }
    }

    public async Remove(configPath: string, key: string)
    {
        await this.EnsureSecretsStoreIsLoaded(configPath);
        
        delete this.secrets[key];
        await this.SaveStore(configPath);
    }

    public async Set(configPath: string, key: string)
    {
        await this.EnsureSecretsStoreIsLoaded(configPath);

        const secret = await password({
            message: `Value for ${key}:`,
            mask: "*",
        });
        const confirmed = await password({
            message: "Confirm:",
            mask: "*",
        });
        if(secret !== confirmed)
            throw new Error("Secrets do not match");

        this.secrets[key] = secret;
        await this.SaveStore(configPath);
    }

    //Private methods
    private async CallGPG(args: string[], passphrase: string, input: string)
    {
        const child = spawn("gpg", 
            [
                "--batch",
                "--yes",
                "--pinentry-mode", "loopback",
                "--passphrase-fd", "3",
                "--no-symkey-cache",
                ...args
            ],
            {
                stdio: ["pipe", "pipe", "pipe", "pipe"],
            }
        );
        
        const chunks: Buffer[] = [];
        const errors: Buffer[] = [];

        child.stdout!.on("data", chunk => chunks.push(chunk));
        child.stderr!.on("data", chunk => errors.push(chunk));
        child.stdin?.end(input);
    
        (child.stdio[3]! as any).end(`${passphrase}\n`);
    
        const exitCode = await new Promise<number | null>((resolve, reject) => {
            child.once("error", reject);
            child.once("close", resolve);
        });
    
        if (exitCode !== 0)
            throw new Error(`GPG decryption failed: ${Buffer.concat(errors).toString()}`);
        
        return Buffer.concat(chunks);
    }

    private async EnsurePassphraseIsCached()
    {
        if(this.storePassphrase !== null)
            return;
        if(this.unlocked)
            console.log("You need to choose a passphrase for the vault. This one needs to be as secure as possible! And please never forget it!");
        
        this.storePassphrase = await password({
            message: "Passphrase to unlock the vault:",
            mask: "*",
        });
        if(this.unlocked)
        {
            const confirm = await password({
                message: "Confirm passphrase to unlock the vault:",
                mask: "*",
            });

            if(confirm !== this.storePassphrase)
                throw new Error("Passphrases do not match");
        }
    }
    
    private async EnsureSecretsStoreIsLoaded(configPath: string)
    {
        if(this.unlocked)
            return;

        const filePath = path.join(configPath, "secrets.json.gpg");
        
        if (!existsSync(filePath))
        {
            this.unlocked = true;
            return;
        }

        await this.EnsurePassphraseIsCached();

        const decrypted = await this.CallGPG(
            [
                "--decrypt",
                filePath,
            ],
            this.storePassphrase!,
            ""
        );

        const text = decrypted.toString("utf-8");
        this.secrets = JSON.parse(text);
    }

    private async SaveStore(configPath: string)
    {
        await this.EnsurePassphraseIsCached();

        const encrypted = await this.CallGPG(
            [
                "--symmetric",
                "--cipher-algo", "AES256",
            ],
            this.storePassphrase!,
            JSON.stringify(this.secrets)
        );

        const filePath = path.join(configPath, "secrets.json.gpg");
        const tempPath = `${filePath}.tmp`;

        writeFileSync(tempPath, encrypted, { mode: 0o600 });
        renameSync(tempPath, filePath);
    }

    //State
    private unlocked: boolean;
    private storePassphrase: string | null;
    private secrets: Dictionary<string>;
}