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
import { Instantiatable } from "@aczwink/acts-util-core";
import { CommandTracingManager, ConnectionsManager, MachineContext, PackageManager, UsersManager } from "@aczwink/node-lxkit";
import { GlobalInjector, Injectable } from "@aczwink/acts-util-node";
import { PackagesController } from "../controllers/PackagesController";
import { StateService } from "./StateService";

//TODO FIX THIS
import { DistroInfoService } from "@aczwink/node-lxkit/dist/services/DistroInfoService";
import { CommandExecutor } from "@aczwink/node-lxkit/dist/services/CommandExecutor";
import { CommandService } from "@aczwink/node-lxkit/dist/services/CommandService";
import { UsersController } from "../controllers/UsersController";
import { Controller, ResourceStatus } from "../Controller";
GlobalInjector.RegisterProvider(CommandExecutor, CommandExecutor);
GlobalInjector.RegisterProvider(CommandService, CommandService);
GlobalInjector.RegisterProvider(CommandTracingManager, CommandTracingManager);
GlobalInjector.RegisterProvider(DistroInfoService, DistroInfoService);
GlobalInjector.RegisterProvider(ConnectionsManager, ConnectionsManager);
GlobalInjector.RegisterProvider(PackageManager, PackageManager);
GlobalInjector.RegisterProvider(UsersManager, UsersManager);

const controllers: Instantiatable<Controller<any>>[] = [
    PackagesController,
    UsersController,
];

@Injectable
export class RealizationService
{
    constructor(private stateService: StateService, private connectionsManager: ConnectionsManager)
    {
    }

    //Public methods
    public async Apply()
    {
        const profile = this.stateService.machineProfile;
        const context = await this.connectionsManager.CreateSSHConnection({
            host: profile.hostName,
            password: profile.password,
            userName: profile.userName
        });

        for (const controller of controllers)
        {
            const instance = GlobalInjector.Resolve(controller);
            const diff = await this.Diff(context, instance);

            if(diff.add.length > 0)
            {
                console.log("Creating " + instance.resourceTypeNames.toLocaleLowerCase() + "...");
                await instance.CreateResources(context, diff.add);

                const resourceNamesAdded = diff.add.map(x => instance.SelectName(x));
                const addedNames = new Set(resourceNamesAdded);
                
                await this.stateService.ModifyState(state => {
                    const resourceDefinitions = instance.SelectObjects(state) ?? [];
                    const untouchedDefinitions = resourceDefinitions.filter(x => !addedNames.has(instance.SelectName(x)));
                    const final = untouchedDefinitions.concat(diff.add);

                    instance.ModifyState(state, final);
                });
            }

            if(diff.remove.length > 0)
                await this.DestroyResources(context, instance, diff.remove);
        }
        
        context.Close();

        console.log("Done.");
    }

    public async Destroy()
    {
        const profile = this.stateService.machineProfile;
        const context = await this.connectionsManager.CreateSSHConnection({
            host: profile.hostName,
            password: profile.password,
            userName: profile.userName
        });

        const realizedState = await this.stateService.ViewRealizedState();

        for (const controller of controllers)
        {
            const instance = GlobalInjector.Resolve(controller);

            const realizedObjects = instance.SelectObjects(realizedState) ?? [];
            const realizedNames = realizedObjects.map(x => instance.SelectName(x));

            await this.DestroyResources(context, instance, realizedNames);
        }

        context.Close();

        console.log("Done.");
    }

    public async Plan()
    {
        const profile = this.stateService.machineProfile;
        const context = await this.connectionsManager.CreateSSHConnection({
            host: profile.hostName,
            password: profile.password,
            userName: profile.userName
        });

        console.log("The following changes would be performed:");

        for (const controller of controllers)
        {
            const instance = GlobalInjector.Resolve(controller);
            const diff = await this.Diff(context, instance);

            console.log(instance.resourceTypeNames + ":");

            for (const entry of diff.add)
                console.log("+", instance.SelectName(entry));
            for (const entry of diff.remove)
                console.log("-", entry);
            if((diff.add.length === 0) && (diff.remove.length === 0))
                console.log("No changes");

            console.log();
        }

        context.Close();
    }

    //Private methods
    private async DestroyResources<T>(context: MachineContext, instance: Controller<T>, resourceNames: string[])
    {
        console.log("Destroying " + instance.resourceTypeNames.toLocaleLowerCase() + "...");
        await instance.DestroyResources(context, resourceNames);

        await this.stateService.ModifyState(state => {
            const resourceDefinitions = instance.SelectObjects(state) ?? [];
            const deletedNames = new Set(resourceNames);
            const remainingDefinitions = resourceDefinitions.filter(x => !deletedNames.has(instance.SelectName(x)));

            instance.ModifyState(state, remainingDefinitions);
        });
    }

    private async Diff<T>(context: MachineContext, instance: Controller<T>)
    {
        const desiredResources = this.stateService.targetState.Values().Map(x => instance.SelectObjects(x)?.Values()).NotUndefined().Flatten().ToMap(x => instance.SelectName(x), x => x);
        const desiredNames = desiredResources.Entries().Map(x => x.key).ToSet();

        const add: T[] = [];
        for (const name of desiredNames)
        {
            const resourceDefinition = desiredResources.get(name)!;
            const status = await instance.TestResourceStatus(context, resourceDefinition);

            switch(status)
            {
                case ResourceStatus.IsMisconfigured:
                    throw new Error("change is currently not implemented");
                case ResourceStatus.Missing:
                    add.push(resourceDefinition);
                    break;
            }
        }

        const realizedState = await this.stateService.ViewRealizedState();
        const realizedObjects = instance.SelectObjects(realizedState) ?? [];
        const wantedPreviously = new Set(realizedObjects.map(x => instance.SelectName(x)));
        const remove = wantedPreviously.Without(desiredNames).ToArray();

        return {
            add,
            remove
        };
    }
}