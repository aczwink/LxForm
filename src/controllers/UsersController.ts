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
import { MachineContext } from "@aczwink/node-lxkit/dist/model/MachineContext";
import { Controller } from "../Controller";
import { UsersManager } from "@aczwink/node-lxkit";
import { SerializedTargetStateDefinitions } from "../SerializedTargetStateDefinitions";

@Injectable
export class UsersController implements Controller<SerializedTargetStateDefinitions.Newest_User>
{
    constructor(private usersManager: UsersManager)
    {
    }

    //Properties
    public get resourceTypeNames(): string
    {
        return "Users";
    }

    public get targetStateDefinitionsDocumentKey(): "users"
    {
        return "users";
    }

    //Public methods
    public async CreateResources(context: MachineContext, resourceDefinitions: SerializedTargetStateDefinitions.Newest_User[]): Promise<void>
    {
        for (const user of resourceDefinitions)
            await this.usersManager.CreateUser(context, user.uid, user.name);
    }

    public async DestroyResources(context: MachineContext, resourceDefinitions: SerializedTargetStateDefinitions.Newest_User[]): Promise<void>
    {
        for (const resourceDefinition of resourceDefinitions)
            await this.usersManager.DeleteUser(context, resourceDefinition.name);
    }

    public ModifyResource(context: MachineContext, from: SerializedTargetStateDefinitions.Newest_User, to: SerializedTargetStateDefinitions.Newest_User): Promise<void>
    {
        throw new Error("Method not implemented.");
    }

    public async RetrieveResource(context: MachineContext, resourceName: string): Promise<SerializedTargetStateDefinitions.Newest_User | null>
    {
        const uid = await this.usersManager.QueryUserId(context, resourceName);
        if(uid === undefined)
            return null;

        return {
            name: resourceName,
            systemGroups: null, //TODO FETCH THEM
            uid,
            version: 1
        };
    }

    public SelectResourceName(resourceDefinition: SerializedTargetStateDefinitions.Newest_User): string
    {
        return resourceDefinition.name;
    }
}