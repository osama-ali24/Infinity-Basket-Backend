/**
 * Created by Majid on 5/9/2018.
 */
let mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp'),
    winston = require('winston');

let schema = mongoose.Schema,
    merchantTypes = new schema({
        name: { type: String, required: true },
        image: { type: String, default: '' },
        isArchive: { type: Boolean, default: false },
        isPreparationTimeRequire: { type: Boolean, default: false },
        isAllergic: { type: Boolean, default: false },
        order: { type: Number, default: 1 }
    });

merchantTypes.plugin(timestamps, 'true');

merchantTypes.index({ name: 1 }, { background: true, name: 'MERCHANT_TYPE_NAME' });

const merchantTypesObject = mongoose.model('merchantTypes', merchantTypes);

merchantTypesObject.findOne({}).then(typesFound => {
    if (!typesFound) {
        let merchantTypesArray = [{
                name: 'Food',
                image: 'https://on-demand-demos.s3-us-west-2.amazonaws.com/ondemand-delivery/1525847832261-foods+(1).jpg',
                isArchive: false,
                isPreparationTimeRequire: false
            },
            {
                name: 'Restaurant',
                image: 'https://on-demand-demos.s3-us-west-2.amazonaws.com/ondemand-delivery/1525847512127-RESTAURANTS+(1).jpeg',
                isArchive: false,
                isPreparationTimeRequire: true
            }
        ];

        merchantTypesObject.insertMany(merchantTypesArray, err => {
            if (err) {
                winston.error(err);
            } else {
                winston.info('Default MerchantTypes are created successfully.');
            }
        });
    } else {
        winston.info('Default MerchantTypes already exists.');
    }
});

module.exports = merchantTypesObject;