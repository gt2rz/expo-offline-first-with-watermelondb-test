import { appSchema, tableSchema } from '@nozbe/watermelondb'

export default appSchema({
    version: 1,
    tables: [
        tableSchema({
            name: 'orders',
            columns: [
                { name: 'date_delivery', type: 'number' },
                { name: 'status_id', type: 'number' },
            ]
        }),
    ]
})
