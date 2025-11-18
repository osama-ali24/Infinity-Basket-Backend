/**
 * Created by Mohsin Jillani on 20/08/2020.
 */
'use strict';

let mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp');

let Schema = mongoose.Schema;

let productCatalouge = new Schema({
    url: [{ type: String }],
    productName: { type: String, default: '' },
    vendorType: { type: Schema.Types.ObjectId, ref: 'merchantTypes', default: null },
    isArchive: { type: Boolean, default: false },
    color: [{ type: String }],
    description: { type: String },
    dimension: {
        width: { type: Number },
        height: { type: Number }
    },
    price: { type: Number },
    quantityInUnit: { type: Number },
    unit: { type: String },
    weight: { type: Number },
    stockAvailability: { type: Number, default: 0 },
    isUploadedUsingCSV: { type: Boolean, default: false }
});

productCatalouge.plugin(timestamps);

module.exports = mongoose.model('productCatalouge', productCatalouge);