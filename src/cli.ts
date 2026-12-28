#!/usr/bin/env node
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

import { subcommands, run } from "cmd-ts";

import { planCommand } from "./commands/plan";
import { applyCommand } from "./commands/apply";
import { destroyCommand } from "./commands/destroy";
import { createInstallerCommand } from "./commands/create-installer";
import { secretsCommands } from "./commands/secrets";

const app = subcommands({
    name: "lxform",
    
    cmds: {
        apply: applyCommand,
        "create-installer": createInstallerCommand,
        destroy: destroyCommand,
        plan: planCommand,
        secrets: secretsCommands,
    },
});

run(app, process.argv.slice(2));