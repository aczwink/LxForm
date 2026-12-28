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

import { MachineContext } from "@aczwink/node-lxkit";
import { SerializedTargetStateDefinitions } from "./SerializedTargetStateDefinitions";

export interface Controller<NewestSerializedTargetStateDefinitionType>
{
    readonly resourceTypeNames: string;
    readonly targetStateDefinitionsDocumentKey: Exclude<keyof SerializedTargetStateDefinitions.Newest_Document, "version">;

    CreateResources(context: MachineContext, resourceDefinitions: NewestSerializedTargetStateDefinitionType[]): Promise<void>;
    DestroyResources(context: MachineContext, resourceDefinitions: NewestSerializedTargetStateDefinitionType[]): Promise<void>;
    ModifyResource(context: MachineContext, from: NewestSerializedTargetStateDefinitionType, to: NewestSerializedTargetStateDefinitionType): Promise<void>;
    RetrieveResource(context: MachineContext, resourceName: string): Promise<NewestSerializedTargetStateDefinitionType | null>;
    SelectResourceName(resourceDefinition: NewestSerializedTargetStateDefinitionType): string;
}