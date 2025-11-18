/**
 * Created by Raza on 06/12/2019.
 */
let mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp');

let Schema = mongoose.Schema;

let webBanner = new Schema({
    type: { type: Number, required: true, default: 1 }, // 1 for image 2 for video
    // startDate: { type: Number },
    // endDate: { type: Number },
    merchantId: { type: Schema.ObjectId, ref: 'accounts', default: null },
    url: { type: String, required: true, default: '' },
    status: { type: Number, required: true, default: 1 }, // 0 => In-Active, 1 => Active, 3 => Deleted
});

webBanner.plugin(timestamps);

module.exports = mongoose.model('webBanner', webBanner);