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
import { Controller } from "../Controller";
import { SerializedTargetStateDefinitions } from "../SerializedTargetStateDefinitions";

@Injectable
export class ServicesController implements Controller<SerializedTargetStateDefinitions.Newest_Service>
{
    constructor(private systemDManager: SystemDManager)
    {
    }

    //Properties
    public get resourceTypeNames(): string
    {
        return "Services";
    }

    public get targetStateDefinitionsDocumentKey(): "services"
    {
        return "services";
    }

    //Public methods
    public async CreateResources(context: MachineContext, resourceDefinitions: SerializedTargetStateDefinitions.Newest_Service[]): Promise<void>
    {
        for (const rd of resourceDefinitions)
        {
            if(rd.state === "enabled")
                await this.systemDManager.EnableService(context, rd.name);
            else
                throw new Error("TODO: implement me");
            //await this.systemDManager.DisableService(context, rd.name); //TODO
        }
    }

    public async DestroyResources(context: MachineContext, resourceDefinitions: SerializedTargetStateDefinitions.Newest_Service[]): Promise<void>
    {
        //TODO
        throw new Error("TODO: implement me");
    }

    public async ModifyResource(context: MachineContext, from: SerializedTargetStateDefinitions.Newest_Service, to: SerializedTargetStateDefinitions.Newest_Service): Promise<void>
    {
        if(to.state === "enabled")
            await this.systemDManager.EnableService(context, to.name);
        else
            throw new Error("TODO: implement me");
    }

    public async RetrieveResource(context: MachineContext, resourceName: string): Promise<SerializedTargetStateDefinitions.Newest_Service | null>
    {
        const isEnabled = await this.systemDManager.IsServiceEnabled(context, resourceName);

        if(isEnabled === null)
            return null;
        
        return {
            name: resourceName,
            state: isEnabled ? "enabled" : "disabled"
        };
    }

    public SelectResourceName(resourceDefinition: SerializedTargetStateDefinitions.Newest_Service): string
    {
        return resourceDefinition.name;
    }
}