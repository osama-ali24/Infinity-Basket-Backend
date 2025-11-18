/**
 * Created by Majid on 5/14/2018.
 */

'use strict';

let mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp'),
    Schema = mongoose.Schema;

let categorySchema = new Schema({
    name: {type: String, required: true},
    isArchive: {type: Boolean, default: false},
    merchant: {type: Schema.Types.ObjectId, ref: 'merchants', required: true},
    productsLinked: {type: Number, default: 0},
    parent: {type: Schema.Types.ObjectId, ref: 'categories'},
    isParentCategory: {type: Boolean, default: false},
    position: {type:Number , default:1}
});

categorySchema.plugin(timestamps);
categorySchema.index({name: 1}, {background: true, name: 'IDX_CATEGORY_NAME'});
categorySchema.index({merchant: 1}, {background: true, name: 'IDX_MERCHANT'});

module.exports = mongoose.model('categories', categorySchema);
