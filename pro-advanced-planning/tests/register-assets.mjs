import { accessSync } from 'node:fs'
import { registerHooks } from 'node:module'

registerHooks({
    load(url, context, nextLoad) {
        if (!url.startsWith('file:') || !new URL(url).pathname.endsWith('.webp')) {
            return nextLoad(url, context)
        }

        accessSync(new URL(url))
        return {
            format: 'module',
            source: `export default ${JSON.stringify(url)}`,
            shortCircuit: true,
        }
    },
})
