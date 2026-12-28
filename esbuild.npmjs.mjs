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
import fs from 'node:fs';
import { createRequire } from 'node:module';
import * as esbuild from 'esbuild';

const require = createRequire(import.meta.url);

const bundledPackages = new Set([
    "@aczwink/acts-util-core",
    "@aczwink/acts-util-node",
    '@aczwink/node-lxkit',
]);

const pkg = JSON.parse(
    fs.readFileSync('package.json', 'utf8')
);

for (const packageName of bundledPackages)
{
    const packageJsonPath = require.resolve(`${packageName}/package.json`);
    const dependency = JSON.parse( fs.readFileSync(packageJsonPath, 'utf8') );
    
    for (const [name, version] of Object.entries(dependency.dependencies ?? {}))
    {
        if(!bundledPackages.has(name))
        {
            pkg.dependencies[name] ??= version;
        }
    }
    
    delete pkg.dependencies[packageName];
}

fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n');

const licenseHeader = `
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
`;

await esbuild.build({
    entryPoints: ['dist/cli.js'],
    outfile: 'dist-npmjs/cli.js',
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    
    banner: {
        js: licenseHeader,
    },
  
    plugins: [{
        name: 'selective-bundling',
        setup(build)
        {
            build.onResolve({ filter: /^[^./]/ }, args => {
                const packageName = args.path.startsWith('@') ? args.path.split('/').slice(0, 2).join('/') : args.path.split('/')[0];
        
                if (bundledPackages.has(packageName))
                    return; // Let esbuild bundle this package
                
                return {
                    path: args.path,
                    external: true,
                };
            });
        },
    }],
});