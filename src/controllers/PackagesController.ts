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
import { Controller, ResourceStatus } from "../Controller";
import { TargetStateDefinition } from "../TargetStateDefinition";

@Injectable
export class PackagesController implements Controller<string>
{
    constructor(private packageManager: PackageManager)
    {
    }

    //Properties
    public get resourceTypeNames(): string
    {
        return "Packages";
    }

    //Public methods
    public async CreateResources(context: MachineContext, resourceDefinitions: string[]): Promise<void>
    {
        await this.packageManager.InstallPackages(context, resourceDefinitions);
    }

    public async DestroyResources(context: MachineContext, resourceNames: string[]): Promise<void>
    {
        await this.packageManager.UninstallPackages(context, resourceNames);
    }

    public ModifyState(state: TargetStateDefinition, resourceDefinitions: string[]): void
    {
        state.packages = resourceDefinitions;
    }

    public SelectName(definition: string): string
    {
        return definition;
    }

    public SelectObjects(targetStateDefinition: TargetStateDefinition): string[] | undefined
    {
        return targetStateDefinition.packages;
    }

    public async TestResourceStatus(context: MachineContext, resourceDefinition: string): Promise<ResourceStatus>
    {
        const installed = await this.packageManager.IsPackageInstalled(context, resourceDefinition);
        if(installed)
            return ResourceStatus.IsCorrectlyConfigured;
        return ResourceStatus.Missing;
    }
}