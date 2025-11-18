var glob = require('glob'),
    path = require('path'),
    env = process.env.NODE_ENV || 'development',
    mongoose = require('mongoose'),
    asyncLib = require('async'),
    _ = require('lodash'),
    winston = require('winston'),
    fs = require('fs'),
    // blueBird = require('bluebird'),
    autoIncrement = require('mongoose-auto-increment');

global.config = {};

module.exports = callback => {

    asyncLib.series([
        envCb => {
            // configuring the environment
            glob('config/env/**/*.json', (err, files) => {

                if (err) {
                    return envCb(err);
                } else {
                    // picking up the environment file
                    config = require(path.join(__dirname, 'env', env + '.json'));
                    _.extend(config, JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf-8')));
                    _.extend(config, {
                        env: env
                    });

                    if (!config) {
                        return envCb('error occured while loading config file!');
                    } else {
                        winston.info('config',config);
                        winston.info("specs " , config.mongodb.host , config.mongodb.db_name);
                        winston.info('loaded config file:', env);

                        let dbURI = '';

                        // if (env === 'production') {
                        //     dbURI = 'mongodb://';

                        //     if (config.mongodb.credentials.username && config.mongodb.credentials.username !== '' &&
                        //         config.mongodb.credentials.password && config.mongodb.credentials.password !== '') {

                        //         dbURI += `${config.mongodb.credentials.username}:${config.mongodb.credentials.password}@`;
                        //     }

                        //     dbURI = dbURI + config.mongodb.hostport + '/' + config.mongodb.db_name + '?authSource=admin';

                        //     console.log(dbURI)
                        // } else {
                            dbURI = config.mongodb.host + config.mongodb.db_name;
                        // }
                        // make connection with mongodb

                        // var dbURI = config.mongodb.host + config.mongodb.db_name;
                        // make connection with mongodb
                        if (!mongoose.connection.readyState) {
                            let options = {
                              useNewUrlParser: true,
                              useUnifiedTopology:true,
                              useCreateIndex:true,
                              useFindAndModify:false
                            };
                            mongoose.connect(dbURI, options);
                            autoIncrement.initialize(mongoose.connection);
                        } else {
                            return envCb();
                        }


                        // when successfully connected
                        mongoose.connection.on('connected', () => {
                            winston.info('mongoose connection open to ' + dbURI);
                            return envCb();
                        });

                        // if the connection throws an error
                        mongoose.connection.on('error', err => {
                            winston.error(err);
                            return envCb(err);
                        });

                        // when the connection is disconnected
                        mongoose.connection.on('disconnected', () => {
                            winston.info('mongoose connection disconnected');
                            return envCb('mongoose connection disconnected');
                        });
                    }
                }
            });

        },
        modelsCb => {
            // load all models

            glob('app/modules/**/*.model.js', (err, files) => {
                if (err) {
                    return modelsCb(err);
                } else {
                    winston.info('models are loading ...');
                    files.forEach(file => {
                        require(path.join(__dirname, '../', file));
                        winston.info(file, 'is loaded');
                    });
                    require('./agenda');
                    return modelsCb();
                }
            });
        }
    ], err => {
        if (err) {
            return callback(err);
        } else {
            return callback();
        }
    });
};
