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
import { GlobalCLIArgumentsManager } from "../services/GlobalCLIArgumentsManager";
import { PackageManager } from "@aczwink/node-lxkit";
import { RealizationService } from "../services/RealizationService";

export const upgradeOSCommand = command({
    name: "upgrade-os",
    description: "Upgrade operating system",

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
        GlobalInjector().Resolve(GlobalCLIArgumentsManager).Configure(args);
        
        await GlobalInjector().Resolve(StateService).ReadConfig(args.configPath);
        //GlobalInjector().Resolve(PackageManager).Upgrade //TODO
        await GlobalInjector().Resolve(RealizationService).Apply();
    }
});