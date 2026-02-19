import { Database } from '@nozbe/watermelondb'
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs'

import schema from './schema'
import Order from './Order'

const adapter = new LokiJSAdapter({
    schema,
    useWebWorker: false,
    useIncrementalIndexedDB: false,
    dbName: 'offlineFirstTest',
    onQuotaExceeded: (error) => {
        // Handle disk quota exceeded error
    },
})

export const database = new Database({
    adapter,
    modelClasses: [
        Order,
    ],
})
