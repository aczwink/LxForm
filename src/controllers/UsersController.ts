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
import { Controller, ResourceStatus } from "../Controller";
import { UsersManager } from "@aczwink/node-lxkit";
import { TargetStateDefinition, UserTargetStateDefinition } from "../TargetStateDefinition";

@Injectable
export class UsersController implements Controller<UserTargetStateDefinition>
{
    constructor(private usersManager: UsersManager)
    {
    }

    //Properties
    public get resourceTypeNames(): string
    {
        return "Users";
    }

    //Public methods
    public async CreateResources(context: MachineContext, resourceDefinitions: UserTargetStateDefinition[]): Promise<void>
    {
        for (const user of resourceDefinitions)
            await this.usersManager.CreateUser(context, user.uid, user.name);
    }

    public async DestroyResources(context: MachineContext, resourceNames: string[]): Promise<void>
    {
        for (const userName of resourceNames)
            await this.usersManager.DeleteUser(context, userName);
    }

    public ModifyState(state: TargetStateDefinition, resourceDefinitions: UserTargetStateDefinition[]): void
    {
        state.users = resourceDefinitions;
    }

    public SelectName(definition: UserTargetStateDefinition): string
    {
        return definition.name;
    }

    public SelectObjects(targetStateDefinition: TargetStateDefinition): UserTargetStateDefinition[] | undefined
    {
        return targetStateDefinition.users;
    }

    public async TestResourceStatus(context: MachineContext, resourceDefinition: UserTargetStateDefinition): Promise<ResourceStatus>
    {
        const uid = await this.usersManager.QueryUserId(context, resourceDefinition.name);
        if(uid === undefined)
            return ResourceStatus.Missing;
        else if(uid !== resourceDefinition.uid)
            return ResourceStatus.IsMisconfigured;

        return ResourceStatus.IsCorrectlyConfigured;
    }
}