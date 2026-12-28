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

export namespace UserTargetStateDefinitions
{
    interface MachineDisk
    {
        rootDisk: true;
        selector: {
            size: number;
        };
    }

    interface MachineProfile
    {
        disks: MachineDisk[];
        hostName: string;
        rootDiskEncryptionSecret: string;
        timeZone: string;
        type: "physical-x86_64-intel" | "virtual";
    }

    interface Service
    {
        name: string;
        state: "enabled";
    }

    interface User
    {
        name: string;
        systemGroups?: string[];
        uid: number;
    }

    export interface Document
    {
        packages?: string[];
        profiles?: MachineProfile[];
        services?: Service[];
        users?: User[];
    }
}