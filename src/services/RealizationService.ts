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
import { EqualsAny, Instantiatable } from "@aczwink/acts-util-core";
import { MachineContext } from "@aczwink/node-lxkit";
import { GlobalInjector, Injectable } from "@aczwink/acts-util-node";
import { PackagesController } from "../controllers/PackagesController";
import { StateService } from "./StateService";
import { UsersController } from "../controllers/UsersController";
import { ServicesController } from "../controllers/ServicesController";
import { GlobalCLIArgumentsManager } from "./GlobalCLIArgumentsManager";
import { Controller } from "../Controller";

const controllers: Instantiatable<Controller<any>>[] = [
    PackagesController,
    ServicesController,
    UsersController,
];

interface Transition<T>
{
    from: T;
    to: T;
}

@Injectable
export class RealizationService
{
    constructor(private globalCLIArgumentsManager: GlobalCLIArgumentsManager, private stateService: StateService)
    {
    }

    //Public methods
    public async Apply()
    {
        const context = await this.globalCLIArgumentsManager.CreateConnectionToHost();

        for (const controller of controllers)
        {
            const instance = GlobalInjector().Resolve(controller);
            const diff = await this.Diff(context, instance);

            if(diff.add.length > 0)
            {
                console.log("Creating " + instance.resourceTypeNames.toLocaleLowerCase() + "...");
                await instance.CreateResources(context, diff.add);

                const resourceNamesAdded = diff.add.map(x => instance.SelectResourceName(x));
                const addedNames = new Set(resourceNamesAdded);
                
                await this.stateService.ModifyState(state => {
                    const resourceDefinitions = state[instance.targetStateDefinitionsDocumentKey];
                    const untouchedDefinitions = resourceDefinitions.filter(x => !addedNames.has(instance.SelectResourceName(x)));
                    const final = untouchedDefinitions.concat(diff.add);

                    state[instance.targetStateDefinitionsDocumentKey] = final as any[];
                });
            }

            if(diff.change.length > 0)
            {
                console.log("Modifying " + instance.resourceTypeNames.toLocaleLowerCase() + "...");
                for (const transition of diff.change)
                {
                    await instance.ModifyResource(context, transition.from, transition.to);

                    const resourceName = instance.SelectResourceName(transition.from);
                    await this.stateService.ModifyState( (state, original) => {
                        const resourceDefinitions = state[instance.targetStateDefinitionsDocumentKey];
                        const untouchedDefinitions = resourceDefinitions.filter(x => instance.SelectResourceName(x) !== resourceName);
                        untouchedDefinitions.push(transition.to);

                        state[instance.targetStateDefinitionsDocumentKey] = untouchedDefinitions as any[];

                        const originalResourceDefinitions = original[instance.targetStateDefinitionsDocumentKey];
                        const idx = originalResourceDefinitions.findIndex(x => instance.SelectResourceName(x) !== resourceName);
                        if(idx === -1)
                            originalResourceDefinitions.push(transition.from);

                        original[instance.targetStateDefinitionsDocumentKey] = originalResourceDefinitions as any[];
                    });
                }
            }

            if(diff.remove.length > 0)
                await this.DestroyResources(context, instance, diff.remove);
            if(diff.reset.length > 0)
                await this.ResetResources(context, instance, diff.reset);
        }
        
        context.Close();

        console.log("Done.");
    }

    public async Destroy()
    {
        const context = await this.globalCLIArgumentsManager.CreateConnectionToHost();

        const state = await this.stateService.ViewState();

        for (const controller of controllers)
        {
            const instance = GlobalInjector().Resolve(controller);

            const realizedObjects = state.realized[instance.targetStateDefinitionsDocumentKey];
            const originalObjects = state.original[instance.targetStateDefinitionsDocumentKey] as any[];

            const remove: any[] = [];
            const reset: Transition<any>[] = [];

            for (const realizedObject of realizedObjects)
            {
                const resourceName = instance.SelectResourceName(realizedObject);

                const original = originalObjects.find(x => instance.SelectResourceName(x) === resourceName);
                if(original === undefined)
                    remove.push(realizedObject);
                else
                    reset.push({ from: realizedObject, to: original})
            }

            await this.DestroyResources(context, instance, remove);
            await this.ResetResources(context, instance, reset);
        }

        context.Close();

        console.log("Done.");
    }

    public async Plan()
    {
        const red = (text: string) => `\x1b[31m${text}\x1b[0m`;
        const green = (text: string) => `\x1b[32m${text}\x1b[0m`;
        const yellow = (text: string) => `\x1b[33m${text}\x1b[0m`;

        const context = await this.globalCLIArgumentsManager.CreateConnectionToHost();

        console.log("The following changes would be performed:");

        for (const controller of controllers)
        {
            const instance = GlobalInjector().Resolve(controller);
            const diff = await this.Diff(context, instance);

            console.log(instance.resourceTypeNames + ":");

            for (const entry of diff.add)
                console.log(" ", green("+"), instance.SelectResourceName(entry));
            for (const entry of diff.change)
                console.log(" ", yellow("~"), instance.SelectResourceName(entry.from));
            for (const entry of diff.remove)
                console.log(red("-"), entry);
            for (const entry of diff.reset)
                console.log(red("-"), entry.from);
            if((diff.add.length === 0) && (diff.change.length === 0) && (diff.remove.length === 0) && (diff.reset.length === 0))
                console.log("  No changes");

            console.log();
        }

        context.Close();
    }

    //Private methods
    private async DestroyResources<T>(context: MachineContext, instance: Controller<T>, resourceDefinitions: T[])
    {
        console.log("Destroying " + instance.resourceTypeNames.toLocaleLowerCase() + "...");
        await instance.DestroyResources(context, resourceDefinitions);

        await this.RemoveFromState(instance, resourceDefinitions.map(x => instance.SelectResourceName(x)));
    }

    private async Diff<T>(context: MachineContext, instance: Controller<T>)
    {
        const desiredResources = this.stateService.targetState[instance.targetStateDefinitionsDocumentKey] as T[];
        const desiredResourcesMap = desiredResources.Values().ToMap(x => instance.SelectResourceName(x), x => x);
        const desiredNames = desiredResourcesMap.Entries().Map(x => x.key).ToSet();

        const add: T[] = [];
        const change: Transition<T>[] = [];
        for (const name of desiredNames)
        {
            const desiredResourceDefinition = desiredResourcesMap.get(name)!;
            const currentResourceDefinition = await instance.RetrieveResource(context, name);

            if(currentResourceDefinition === null)
                add.push(desiredResourceDefinition);
            else if(!EqualsAny(currentResourceDefinition, desiredResourceDefinition))
                change.push({ from: currentResourceDefinition, to: desiredResourceDefinition });
        }

        const state = await this.stateService.ViewState();
        const realizedObjects = state.realized[instance.targetStateDefinitionsDocumentKey] as T[];
        const originalObjects = state.original[instance.targetStateDefinitionsDocumentKey] as T[];

        const remove: T[] = [];
        const reset: Transition<T>[] = [];
        for (const realizedObject of realizedObjects)
        {
            const name = instance.SelectResourceName(realizedObject);
            if(!desiredNames.has(name))
            {
                const original = originalObjects.find(x => instance.SelectResourceName(x) === name);
                if(original === undefined)
                    remove.push(realizedObject);
                else
                    reset.push({ from: realizedObject, to: original });
            }
        }

        return {
            add,
            change,
            remove,
            reset
        };
    }

    private async RemoveFromState<T>(instance: Controller<T>, resourceNames: string[])
    {
        const resourceNamesSet = new Set(resourceNames);

        await this.stateService.ModifyState( (state, original) => {
            const resourceDefinitions = state[instance.targetStateDefinitionsDocumentKey] as T[];
            const remainingDefinitions = resourceDefinitions.filter(x => !resourceNamesSet.has(instance.SelectResourceName(x)));

            state[instance.targetStateDefinitionsDocumentKey] = remainingDefinitions as any[];

            const origResourceDefinitions = original[instance.targetStateDefinitionsDocumentKey] as T[];
            const remainingOrigDefinitions = origResourceDefinitions.filter(x => !resourceNamesSet.has(instance.SelectResourceName(x)));

            original[instance.targetStateDefinitionsDocumentKey] = remainingOrigDefinitions as any[];
        });
    }

    private async ResetResources<T>(context: MachineContext, instance: Controller<T>, transitions: Transition<T>[])
    {
        console.log("Resetting " + instance.resourceTypeNames.toLocaleLowerCase() + "...");

        for (const transition of transitions)
        {
            await instance.ModifyResource(context, transition.from, transition.to);

            const resourceName = instance.SelectResourceName(transition.from);
            await this.RemoveFromState(instance, [resourceName]);
        }
    }
}