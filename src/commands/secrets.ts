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
import { command, option, positional, string, subcommands } from "cmd-ts";
import { GlobalInjector } from "@aczwink/acts-util-node";
import { SecretsService } from "../services/SecretsService";

const configPath = option({
    long: "config",
    short: "c",
    type: string,
    defaultValue() {
        return process.cwd();
    },
});

const listCommand = command({
    name: "list",
    description: "List stored secret names",
    
    args: {
        configPath,
    },

    handler: async (args) => {
        await GlobalInjector().Resolve(SecretsService).List(args.configPath);
    },
});

const removeCommand = command({
    name: "remove",
    description: "Remove a secret",
    
    args: {
        configPath,
        key: positional({
            type: string,
            displayName: "key",
        }),
    },
    
    handler: async (args) => {
        await GlobalInjector().Resolve(SecretsService).Remove(args.configPath, args.key);
    },
});

const setCommand = command({
    name: "set",
    description: "Set or update a secret",
    
    args: {
        configPath,
        key: positional({
            type: string,
            displayName: "key",
        }),
    },
    
    handler: async (args) => {
        await GlobalInjector().Resolve(SecretsService).Set(args.configPath, args.key);
    },
});

export const secretsCommands = subcommands({
    name: "secret",
    description: "Manage secrets",

    cmds: {
        list: listCommand,
        remove: removeCommand,
        set: setCommand,
    }
});