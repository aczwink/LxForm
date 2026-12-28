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
import { MachineContext, PackageManager } from "@aczwink/node-lxkit";
import { Controller } from "../Controller";
import { SerializedTargetStateDefinitions } from "../SerializedTargetStateDefinitions";

@Injectable
export class PackagesController implements Controller<SerializedTargetStateDefinitions.Newest_Package>
{
    constructor(private packageManager: PackageManager)
    {
    }

    //Properties
    public get resourceTypeNames(): string
    {
        return "Packages";
    }

    public get targetStateDefinitionsDocumentKey(): "packages"
    {
        return "packages";
    }

    //Public methods
    public async CreateResources(context: MachineContext, resourceDefinitions: SerializedTargetStateDefinitions.Newest_Package[]): Promise<void>
    {
        await this.packageManager.InstallPackages(context, resourceDefinitions.map(x => x.name));
    }

    public async DestroyResources(context: MachineContext, resourceDefinitions: SerializedTargetStateDefinitions.Newest_Package[]): Promise<void>
    {
        await this.packageManager.UninstallPackages(context, resourceDefinitions.map(x => x.name));
    }

    public ModifyResource(context: MachineContext, from: SerializedTargetStateDefinitions.Newest_Package, to: SerializedTargetStateDefinitions.Newest_Package): Promise<void>
    {
        throw new Error("Method not implemented.");
    }

    public async RetrieveResource(context: MachineContext, resourceName: string): Promise<SerializedTargetStateDefinitions.Newest_Package | null>
    {
        const installed = await this.packageManager.IsPackageInstalled(context, resourceName);
        if(!installed)
            return null;

        return {
            name: resourceName,
            state: "installed",
            version: 1,
        };
    }

    public SelectResourceName(resourceDefinition: SerializedTargetStateDefinitions.Newest_Package): string
    {
        return resourceDefinition.name;
    }
}