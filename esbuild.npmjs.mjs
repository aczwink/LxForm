import * as esbuild from 'esbuild';

await esbuild.build({
    entryPoints: ['dist/cli.js'],
    outfile: 'dist-npmjs/cli.js',
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
  
    plugins: [{
        name: 'selective-bundling',
        setup(build)
        {
            build.onResolve({ filter: /^[^./]/ }, args => {
                const packageName = args.path.startsWith('@') ? args.path.split('/').slice(0, 2).join('/') : args.path.split('/')[0];
        
                if(packageName.startsWith("@aczwink"))
                    return; // Let esbuild bundle this package
                
                return {
                    path: args.path,
                    external: true,
                };
            });
        },
    }],
});