import { Model } from '@nozbe/watermelondb'
import { field, date, readonly } from '@nozbe/watermelondb/decorators'

export default class Order extends Model {
    static table = 'orders'

    @field('date_delivery') date_delivery
    @field('status_id') status_id
}

