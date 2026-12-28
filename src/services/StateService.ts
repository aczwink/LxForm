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
import { Injectable, LockedProperty, ReadObjectFile } from "@aczwink/acts-util-node";
import { UserTargetStateDefinitions } from "../UserTargetStateDefinitions";
import { SerializedTargetStateDefinitions } from "../SerializedTargetStateDefinitions";

interface StateFileData
{
    realized: SerializedTargetStateDefinitions.AnyVersion_Document;
    original: SerializedTargetStateDefinitions.AnyVersion_Document;
}

@Injectable
export class StateService
{
    constructor()
    {
        this.combinedTargetState = {
            packages: [],
            profiles: [],
            services: [],
            users: [],
            version: 1
        };
        this._machineProfile = null;
        this.savedState = new LockedProperty({
            original: {
                packages: [],
                profiles: [],
                services: [],
                users: [],
                version: 1
            },
            realized: {
                packages: [],
                profiles: [],
                services: [],
                users: [],
                version: 1
            },
        });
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
    public async ModifyState(modifier: (realized: SerializedTargetStateDefinitions.Newest_Document, original: SerializedTargetStateDefinitions.Newest_Document) => void)
    {
        const lock = await this.savedState.Lock();

        modifier(lock.value.realized, lock.value.original);
        await fs.promises.writeFile(this.realizedStatePath, JSON.stringify(lock.value));

        lock.Release();
    }

    public async ReadConfig(configDirPath: string)
    {
        this.realizedStatePath = path.join(configDirPath, "lxform-state.json");
        
        await this.ReadConfigDirectory(configDirPath);

        this.combinedTargetState = this.ComputeCombinedSerializedState();
        if(this.combinedTargetState.profiles.length === 1)
            this._machineProfile = this.combinedTargetState.profiles[0]!;
    }

    public async ViewState()
    {
        const lock = await this.savedState.Lock();
        const value = lock.value;
        lock.Release();

        return value;
    }

    //Private methods
    private ComputeCombinedSerializedState()
    {
        function combine(a: SerializedTargetStateDefinitions.Newest_Document, b: SerializedTargetStateDefinitions.Newest_Document): SerializedTargetStateDefinitions.Newest_Document
        {
            return {
                packages: a.packages.concat(b.packages),
                profiles: a.profiles.concat(b.profiles),
                services: a.services.concat(b.services),
                users: a.users.concat(b.users),
                version: 1
            };
        }

        function convert(doc: UserTargetStateDefinitions.Document): SerializedTargetStateDefinitions.Newest_Document
        {
            return {
                packages: doc.packages?.map(x => ({
                    name: x,
                    state: "installed",
                    version: 1
                })) ?? [],
                profiles: doc.profiles?.map(x => ({
                    version: 1,
                    disks: x.disks,
                    hostName: x.hostName,
                    rootDiskEncryptionSecret: x.rootDiskEncryptionSecret,
                    timeZone: x.timeZone,
                    type: x.type,
                })) ?? [],
                services: doc.services?.map(x => ({
                    name: x.name,
                    state: x.state
                })) ?? [],
                users: doc.users?.map(x => ({
                    version: 1,
                    name: x.name,
                    systemGroups: x.systemGroups ?? null,
                    uid: x.uid,
                })) ?? [],
                version: 1
            };
        }

        return this.targetStateDefs.Values().Map(convert).Accumulate(combine);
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
                
                this.savedState = new LockedProperty(parsed);

                continue;
            }

            if(stats.isDirectory())
                await this.ReadConfigDirectory(childPath);
            else if(child.endsWith(".yml") || child.endsWith(".yaml"))
            {
                const parsed = await ReadObjectFile<UserTargetStateDefinitions.Document>(childPath);

                //TODO: validate data against schema

                this.targetStateDefs.push(parsed);
            }
        }
    }

    //State
    private combinedTargetState: SerializedTargetStateDefinitions.Newest_Document;
    private _machineProfile: SerializedTargetStateDefinitions.Newest_MachineProfile | null;
    private realizedStatePath: string;
    private savedState: LockedProperty<StateFileData>;
    private targetStateDefs: UserTargetStateDefinitions.Document[];
}