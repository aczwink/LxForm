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

import { GlobalInjector } from "@aczwink/acts-util-node";
import { command, flag, option, string } from "cmd-ts";
import { StateService } from "../services/StateService";
import { CommandTracingManager, StandardStreamsCommandTracingHandler } from "@aczwink/node-lxkit";
import { InstallerCreationService } from "../services/InstallerCreationService";

export const createInstallerCommand = command({
    name: "create-installer",
    description: "Create installation scripts",

    args: {
        configPath: option({
            long: "config",
            short: "c",
            type: string,
            defaultValue() {
                return process.cwd();
            },
        }),
        verbose: flag({
            long: "verbose",
            short: "v",
        })
    },

    handler: async (args) => {
        if(args.verbose)
            GlobalInjector().Resolve(CommandTracingManager).EnableTracing(new StandardStreamsCommandTracingHandler);

        await GlobalInjector().Resolve(StateService).ReadConfig(args.configPath);
        await GlobalInjector().Resolve(InstallerCreationService).CreateInstaller();
    }
});