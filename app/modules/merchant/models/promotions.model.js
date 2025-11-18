/**
 * Created by Majid on 5/29/2018.
 */

let mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp'),
    Schema = mongoose.Schema;

let promotionsSchema = new Schema({
    label: { type: String, default: '' },
    image: { type: String, required: true },
    discountPercentage: { type: Number, default: 0 },
    startDate: { type: Number },
    endDate: { type: Number },
    status: { type: Number, default: 0 }, // 0=Pending, 1=Accepted, 2=Rejected, 3=Expired, 4=Archived
    merchant: { type: Schema.Types.ObjectId, ref: 'accounts', default: null },
    url: { type: String, default: '' },
    type: { type: Number, default: 1 }, // 1 => merchant-promotions, 2 => admin-promotions
    cityIds: {
        type: [{ type: Schema.Types.ObjectId, ref: 'cities' }],
        default: []
    },
    merchantTypeIds: {
        type: [{ type: Schema.Types.ObjectId, ref: 'merchantTypes' }],
        default: []
    }
});

promotionsSchema.plugin(timestamps);

module.exports = mongoose.model('promotions', promotionsSchema);