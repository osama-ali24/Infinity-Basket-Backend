/**
 * Created by Majid on 5/14/2018.
 */

'use strict';

let mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp'),
    Schema = mongoose.Schema,
    global = require('../../globals/global.library');

let option = [{
        option: { type: String, required: true },
        price: { type: Number, default: 0 },
        isArchive: { type: Boolean, default: false }
    }],
    sideOptions = {
        title: { type: String, required: true },
        select: { type: Number, required: true }, // 1 for single, 2 for multiple
        options: { type: option }
    };

let productsSchema = new Schema({
    name: { type: String, required: true },
    description: { type: String, default: '' },
    image: [{ type: String, required: true }],
    unit: { type: String, required: true },
    quantityInUnit: { type: Number, default: 0 },
    category: { type: Schema.Types.ObjectId, ref: 'categories' },
    promotionId: { type: Schema.Types.ObjectId, ref: 'promotions' },
    stockAvailable: { type: Number, default: 0 },
    stockSold: { type: Number, default: 0 },
    price: { type: Number, required: true },
    discountedPrice: { type: Number, default: 0 },
    promotionalPrice: { type: Number, default: 0 },
    merchant: { type: Schema.Types.ObjectId, ref: 'accounts' },
    isArchive: { type: Boolean, default: false },
    sideOptions: [sideOptions],
    isAgeRestricted: { type: Boolean, default: false },
    isAllergies: { type: Boolean, default: false },
    isUploadedUsingCSV: { type: Boolean, default: false },
    alias: { type: String, default: ''}
});

productsSchema.plugin(timestamps);
productsSchema.index({ name: 1 }, { background: true, name: 'IDX_PRODUCT_NAME' });
productsSchema.index({ price: 1 }, { background: true, name: 'IDX_PRODUCT_PRICE' });

productsSchema.pre('save', function (next) {
    let product = this;

    if (product.name && product.isModified('name')) {
        product.alais = global.generateAlias(product.name);
    }

    next();
});


module.exports = mongoose.model('products', productsSchema);
