/**
 * Created by Raza on 06/12/2019.
 */
let mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp');

let Schema = mongoose.Schema;

let advertisement = new Schema({
    type: { type: Number, required: true, default: 1 }, // 1 for home Screen, 2 for full screen, 3 for banner add 
    name: { type: String, required: true, default: '' },
    redirectUrl: { type: String, default: '' },
    startDate: { type: Number },
    endDate: { type: Number },
    imageUrl: { type: String, required: true, default: '' },
    duration: { type: Number, required: true, default: 0 },
    status: { type: Number, required: true, default: 1 }, // 0 => In-Active, 1 => Active, 2 => Expired, 3 => Deleted
    cityIds: {
        type: [{ type: Schema.Types.ObjectId, ref: 'cities' }],
        default: []
    },
    screensForBannerAdd: { type: [{ type: Number }], default: [] }, // 1 for cart, 2 for Add Instructions, 3 For Checkout
    fullScreenAddoptions: { type: [{ type: Number }], default: [] }, // 1 for cart, 2 for Add Instructions, 3 For Checkout,
    priority: { type: Number, required: true, default: 1 },
});

advertisement.plugin(timestamps);

module.exports = mongoose.model('advertisement', advertisement);