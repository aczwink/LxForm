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

export namespace SerializedTargetStateDefinitions
{
    export interface MachineProfileV1
    {
        version: 1;

        disks: {
            rootDisk: true;
            selector: {
                size: number;
            };
        }[];
        hostName: string;
        rootDiskEncryptionSecret: string;
        timeZone: string;
        type: "physical-x86_64-intel" | "virtual";
    }

    export interface PackageV1
    {
        version: 1;

        name: string;
        state: "installed";
    }

    interface ServiceV1
    {
        name: string;
        state: "disabled" | "enabled";
    }

    export interface UserV1
    {
        version: 1;

        name: string;
        systemGroups: string[] | null;
        uid: number;
    }

    type AnyVersion_MachineProfile = MachineProfileV1;
    type AnyVersion_Package = PackageV1;
    type AnyVersion_Service = ServiceV1;
    type AnyVersion_User = UserV1;
    
    export interface DocumentV1
    {
        version: 1;
        packages: AnyVersion_Package[];
        profiles: AnyVersion_MachineProfile[];
        services: AnyVersion_Service[];
        users: AnyVersion_User[];
    }

    export type AnyVersion_Document = DocumentV1;

    export type Newest_Document = DocumentV1;
    export type Newest_MachineProfile = MachineProfileV1;
    export type Newest_Package = PackageV1;
    export type Newest_Service = ServiceV1;
    export type Newest_User = UserV1;
}