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
import { MachineContext, SystemDManager } from "@aczwink/node-lxkit";
import { Controller, ResourceStatus } from "../Controller";
import { ServiceTargetStateDefinition, TargetStateDefinition } from "../TargetStateDefinition";

@Injectable
export class ServicesController implements Controller<ServiceTargetStateDefinition>
{
    constructor(private systemDManager: SystemDManager)
    {
    }

    //Properties
    public get resourceTypeNames(): string
    {
        return "Services";
    }

    //Public methods
    public async CreateResources(context: MachineContext, resourceDefinitions: ServiceTargetStateDefinition[]): Promise<void>
    {
        for (const rd of resourceDefinitions)
        {
            if(rd.state === "enabled")
                await this.systemDManager.EnableService(context, rd.name);
            //await this.systemDManager.DisableService(context, rd.name); //TODO
        }
    }

    public async DestroyResources(context: MachineContext, resourceNames: string[]): Promise<void>
    {
        //TODO: capture the original state
        throw new Error("TODO: implement me");
    }

    public ModifyState(state: TargetStateDefinition, resourceDefinitions: ServiceTargetStateDefinition[]): void
    {
        state.services = resourceDefinitions;
    }

    public SelectName(definition: ServiceTargetStateDefinition): string
    {
        return definition.name;
    }

    public SelectObjects(targetStateDefinition: TargetStateDefinition): ServiceTargetStateDefinition[] | undefined
    {
        return targetStateDefinition.services;
    }

    public async TestResourceStatus(context: MachineContext, resourceDefinition: ServiceTargetStateDefinition): Promise<ResourceStatus>
    {
        const isEnabled = await this.systemDManager.IsServiceEnabled(context, resourceDefinition.name);
        const shouldBeEnabled = resourceDefinition.state === "enabled";

        if(isEnabled === shouldBeEnabled)
            return ResourceStatus.IsCorrectlyConfigured;
        if((isEnabled === null) && shouldBeEnabled)
            return ResourceStatus.Missing;
        return ResourceStatus.IsMisconfigured;
    }
}