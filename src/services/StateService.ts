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
import fs from "fs";
import path from "path";
import yaml from "yaml";
import { Injectable, LockedProperty } from "@aczwink/acts-util-node";
import { MachineProfile, TargetStateDefinition } from "../TargetStateDefinition";

@Injectable
export class StateService
{
    constructor()
    {
        this.combinedTargetState = {};
        this._machineProfile = null;
        this.realizedState = new LockedProperty({});
        this.realizedStatePath = "";
        this.targetStateDefs = [];
    }

    //Properties
    public get machineProfile()
    {
        if(this._machineProfile === null)
            throw new Error("Machine profile not set.");
        return this._machineProfile!;
    }

    public get targetState()
    {
        return this.combinedTargetState;
    }

    //Public methods
    public async ModifyState(modifier: (state: TargetStateDefinition) => void)
    {
        const lock = await this.realizedState.Lock();

        modifier(lock.value);
        await fs.promises.writeFile(this.realizedStatePath, JSON.stringify(lock.value));

        lock.Release();
    }

    public async ReadConfig(configDirPath: string)
    {
        this.realizedStatePath = path.join(configDirPath, "lxform-state.json");
        
        await this.ReadConfigDirectory(configDirPath);

        this.combinedTargetState = this.ComputeCombinedState();
        if(this.combinedTargetState.profiles?.length === 1)
            this._machineProfile = this.combinedTargetState.profiles[0]!;
    }

    public async ViewRealizedState()
    {
        const lock = await this.realizedState.Lock();
        const value = lock.value;
        lock.Release();

        return value;
    }

    //Private methods
    private ComputeCombinedState()
    {
        function combine_arrays(result: TargetStateDefinition, a: TargetStateDefinition, b: TargetStateDefinition, key: keyof TargetStateDefinition)
        {
            const v1 = a[key];
            const v2 = b[key];
            if((v1 !== undefined) && (v2 !== undefined))
                (result as any)[key] = v1.concat(v2);
            else
                (result as any)[key] = v1 ?? v2;
        }

        function combine(a: TargetStateDefinition, b: TargetStateDefinition)
        {
            const result: TargetStateDefinition = {};

            combine_arrays(result, a, b, "packages");
            combine_arrays(result, a, b, "profiles");
            combine_arrays(result, a, b, "services");
            combine_arrays(result, a, b, "users");

            return result;
        }

        return this.targetStateDefs.reduce(combine, {});
    }

    private async ReadConfigDirectory(configDirPath: string)
    {
        const children = await fs.promises.readdir(configDirPath, "utf-8");
        for (const child of children)
        {
            const childPath = path.join(configDirPath, child);
            const stats = await fs.promises.stat(childPath);

            if(childPath === this.realizedStatePath)
            {
                const data = await fs.promises.readFile(childPath, "utf-8");
                const parsed = JSON.parse(data);
                
                this.realizedState = new LockedProperty(parsed);

                continue;
            }

            if(stats.isDirectory())
                await this.ReadConfigDirectory(childPath);
            else
            {
                const data = await fs.promises.readFile(childPath, "utf-8");
                const parsed = yaml.parse(data);

                //TODO: validate data against schema

                this.targetStateDefs.push(parsed);
            }
        }
    }

    //State
    private combinedTargetState: TargetStateDefinition;
    private _machineProfile: MachineProfile | null;
    private realizedStatePath: string;
    private realizedState: LockedProperty<TargetStateDefinition>;
    private targetStateDefs: TargetStateDefinition[];
}