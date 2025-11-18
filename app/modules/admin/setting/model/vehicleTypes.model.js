/**
 * Created by Majid on 5/17/2018.
 */
let mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp'),
    winston = require('winston');

let schema = mongoose.Schema,
    vehicleTypes = new schema({
        name: { type: String, required: true }
    });

vehicleTypes.plugin(timestamps, 'true');

vehicleTypes.index({name: 1}, {background: true, name: 'VEHICLE_NAME'});

const vehiclesObject = mongoose.model('vehicleTypes', vehicleTypes);

vehiclesObject.findOne({}).then(typesFound => {
    if ( !typesFound ) {
        let vehicleTypesArray = [
            {
                _id: '5b0542a7377b3611f0b4a68a',
                name: 'Motor Cycle'
            },
            {
                _id: '5b0542a7377b3611f0b4a68b',
                name: 'Car'
            },
            {
                _id: '5b0542a7377b3611f0b4a68c',
                name: 'Minivan'
            },
            {
                _id: '5b0542a7377b3611f0b4a68d',
                name: 'Pickup Truck'
            },
            {
                _id: '5b0542a7377b3611f0b4a68e',
                name: 'Full Size Van'
            },
            {
                _id: '5b0542a7377b3611f0b4a68f',
                name: 'Truck'
            }
        ];

        vehiclesObject.insertMany(vehicleTypesArray, err => {
            if ( err ) {
                winston.error(err);
            } else {
                winston.info('Default vehicle types are created successfully.');
            }
        });
    }
    else {
        winston.info('Default vehicle types already exists.');
    }
});

module.exports = vehiclesObject;
