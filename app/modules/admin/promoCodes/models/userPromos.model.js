/**
 * Created by Raza on 27/11/2019.
 */
'use strict';

let mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp');

let Schema = mongoose.Schema;

let userPromos = new Schema({
    usedCount: {
        type: Number,
        required: true,
        default: 0
    },
    userId: { type: Schema.Types.ObjectId, ref: 'accounts', default: null },
    promoCodeId: { type: Schema.Types.ObjectId, ref: 'promoCodes', default: null },
});

userPromos.plugin(timestamps);

module.exports = mongoose.model('userPromos', userPromos);