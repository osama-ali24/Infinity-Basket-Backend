/**
 * Created by Majid on 5/9/2018.
 */
const // passport = require('passport'),
// winston = require('winston'),
    _ = require('lodash'),
    // request = require('request'),
    responseModule = require('../../../../config/response'),
    // globalLib = require('../../globals/global.library.js'),
    mongoose = require('mongoose'),
    axios = require('axios'),
    // multer = require('../../../../config/multer'),
    cities = mongoose.model('cities');

let addCity = (req, res, next) => {
    const name = _.startCase(_.trim(req.body.name)),
        regionName = _.startCase(_.trim(req.body.regionName)),
        address = _.startCase(_.trim(req.body.address)),
        country = _.startCase(_.trim(req.body.country));

    let filters = {
            name: regionName,
            country: country,
            isArchive: false
        },
        cityObject = {
            name: regionName,
            country: country,
            address: address,
            city: name
        };

    let url = 'https://nominatim.openstreetmap.org/search.php?q=' + name + '+' + country + '&polygon_geojson=1&format=json';


    return cities.findOne(filters).then(cityFound => {
        if (cityFound) {
            throw { msgCode: 4001 };
        } else {
            return axios.get(url);
        }
    }).then(response => {
        if (response.status == 200) {
            let data = response.data,
                zeroPointFound = 0,
                areaCoordinatesFound = 0;

            if (data && data.length > 0) {
                data.forEach(item => {
                    if (item.type === 'city' && zeroPointFound === 0) {
                        cityObject.zeroPointLocation = {
                            type: 'Point',
                            coordinates: [item.lon, item.lat]
                        };
                        zeroPointFound++;
                    } else if ((item.type === 'administrative' || item.class === 'boundary') && areaCoordinatesFound === 0) {
                        if (item.geojson.type === 'MultiPolygon') {
                            cityObject.areaCoordinatesMultiPolygon = {
                                type: 'MultiPolygon',
                                coordinates: item.geojson.coordinates
                            };
                            areaCoordinatesFound++;
                        }
                        if (item.geojson.type === 'Polygon') {
                            cityObject.areaCoordinatesPolygon = {
                                type: 'Polygon',
                                coordinates: item.geojson.coordinates
                            };
                            areaCoordinatesFound++;
                        }
                    }
                    if (zeroPointFound && areaCoordinatesFound) {
                        return;
                    }
                });
                if (zeroPointFound && areaCoordinatesFound) {
                    let newCity = new cities(cityObject);
                    return newCity.save();
                } else {
                    return 1;
                }
            } else {
                return 1;
            }
        } else {
            throw { msgCode: 4007 };
        }
    }).then(cityCreated => {
        if (cityCreated) {
            if (cityCreated === 1) {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'City coordinates not found, Please draw manually.',
                    data: {
                        cityCoordinates: false,
                        city: {}
                    }
                });
            } else {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'City created successfully.',
                    data: {
                        cityCoordinates: true,
                        city: cityCreated
                    }
                });
            }
        } else {
            throw { msgCode: 4002 };
        }
    }).catch(err => {
        return next({ msgCode: err.msgCode || 4002 });
    });

};

let editCity = (req, res, next) => {
    const cityId = _.trim(req.body.cityId),
        name = _.trim(req.body.name) || null,
        isArchive = req.body.isArchive;

    let filters = {
        _id: cityId
    };

    let updateFields = {};


    if (name) {
        updateFields.name = name;
    }
    updateFields.isArchive = isArchive;

    let promise = new Promise((resolve, reject) => {
        if (name) {
            return cities.findOne({ name: name, _id: { $ne: cityId }, isArchive: false }).then(cityFound => {
                resolve(cityFound);
            }).catch(err => {
                reject({ msgCode: 4004 });
            });
        } else {
            resolve(null);
        }
    });

    return promise.then((cityFound) => {
        if (cityFound) {
            throw { msgCode: 4001 };
        } else {
            return cities.findOneAndUpdate(filters, { $set: updateFields }, { new: true });
        }
    }).then(cityUpdated => {
        if (cityUpdated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'City updated successfully.',
                data: { city: cityUpdated }
            });
        } else {
            throw { msgCode: 4004 };
        }
    }).catch(err => {
        return next({ msgCode: err.msgCode });
    });
};

let detailCity = (req, res, next) => {
    const cityId = _.trim(req.body.cityId);

    let filters = {
        _id: cityId
    };

    return cities.findOne(filters).then(cityFound => {
        responseModule.successResponse(res, {
            success: 1,
            message: 'City fetched successfully.',
            data: {
                city: cityFound
            }
        });
    }).catch(err => {
        return next({ msgCode: 4011 });
    });
};

let getCities = (req, res, next) => {
    const offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 10,
        search = _.trim(req.body.searchText) || '';

    let filters = {
        name: {
            $regex: search,
            $options: 'i'
        }
    };

    let fields = {
        name: 1,
        isArchive: 1,
        city: 1
    };

    let totalRecords = 0;
    return cities.count(filters).then(count => {
        totalRecords = count;
        return cities.find(filters, fields).skip(offset).limit(limit).sort({ createdAt: -1 });
    }).then((citiesFound) => {
        responseModule.successResponse(res, {
            success: 1,
            message: 'Cities listing fetched successfully.',
            data: {
                cities: citiesFound,
                totalRecords: totalRecords
            }
        });
    }).catch(err => {
        return next({ msgCode: 4005 });
    });
};

let addCityCustom = (req, res, next) => {
    const name = _.startCase(_.trim(req.body.name)),
        country = _.startCase(_.trim(req.body.country)),
        regionName = _.startCase(_.trim(req.body.regionName)),
        address = _.startCase(_.trim(req.body.address)),
        zeroPointLocation = req.body.zeroPointLocation,
        areaCoordinatesMultiPolygon = req.body.areaCoordinatesMultiPolygon || null,
        areaCoordinatesPolygon = req.body.areaCoordinatesPolygon || null;

    if (!areaCoordinatesPolygon && !areaCoordinatesMultiPolygon) {
        return next({ msgCode: 4012 });
    }

    if ((areaCoordinatesPolygon && areaCoordinatesPolygon.length > 0) && (areaCoordinatesMultiPolygon && areaCoordinatesMultiPolygon.length > 0)) {
        return next({ msgCode: 4013 });
    }

    let filters = {
            name: regionName,
            country: country,
            isArchive: false
        },
        cityObject = {
            name: regionName,
            country: country,
            zeroPointLocation: {
                type: 'Point',
                coordinates: zeroPointLocation
            },
            areaCoordinatesMultiPolygon: {
                type: 'MultiPolygon',
                coordinates: areaCoordinatesMultiPolygon || []
            },
            areaCoordinatesPolygon: {
                type: 'Polygon',
                coordinates: areaCoordinatesPolygon || []
            },
            address: address,
            city: name
        };


    return cities.findOne(filters).then(cityFound => {
        if (cityFound) {
            throw { msgCode: 4001 };
        } else {
            let newCity = new cities(cityObject).save();

            return newCity;
        }
    }).then(cityCreated => {
        if (cityCreated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'City created successfully.',
                data: {
                    cityCoordinates: true,
                    city: cityCreated
                }
            });
        } else {
            throw { msgCode: 4002 };
        }
    }).catch(err => {
        console.log('err', err);
        return next({ msgCode: err.msgCode || 4002 });
    });

};

let fetchCityCoordinates = (req, res, next) => {
    const name = _.startCase(_.trim(req.body.name)),
        country = _.startCase(_.trim(req.body.country));

    let zeroPointLocation = null,
        areaCoordinatesMultiPolygon = null,
        areaCoordinatesPolygon = null;

    let url = 'https://nominatim.openstreetmap.org/search.php?q=' + name + '+' + country + '&polygon_geojson=1&format=json';


    return axios.get(url).then(response => {
        if (response.status == 200) {
            let data = response.data,
                zeroPointFound = 0,
                areaCoordinatesFound = 0;

            if (data && data.length > 0) {
                data.forEach(item => {
                    if (item.type === 'city' && zeroPointFound === 0) {
                        zeroPointLocation = {
                            type: 'Point',
                            coordinates: [item.lon, item.lat]
                        };
                        zeroPointFound++;
                    } else if ((item.type === 'administrative' || item.class === 'boundary') && areaCoordinatesFound === 0) {
                        if (item.geojson.type === 'MultiPolygon') {
                            areaCoordinatesMultiPolygon = {
                                type: 'MultiPolygon',
                                coordinates: item.geojson.coordinates
                            };
                            areaCoordinatesFound++;
                        }
                        if (item.geojson.type === 'Polygon') {
                            areaCoordinatesPolygon = {
                                type: 'Polygon',
                                coordinates: item.geojson.coordinates
                            };
                            areaCoordinatesFound++;
                        }
                    }
                    if (zeroPointFound && areaCoordinatesFound) {
                        return;
                    }
                });
                if (zeroPointFound && areaCoordinatesFound) {
                    return responseModule.successResponse(res, {
                        success: 1,
                        message: 'City coordinates fetched successfully.',
                        data: {
                            cityCoordinates: true,
                            city: {
                                name: name,
                                country: country,
                                zeroPointLocation: zeroPointLocation,
                                areaCoordinatesMultiPolygon: areaCoordinatesMultiPolygon,
                                areaCoordinatesPolygon: areaCoordinatesPolygon
                            }
                        }
                    });
                } else {
                    return responseModule.successResponse(res, {
                        success: 1,
                        message: 'City coordinates not found.',
                        data: {
                            cityCoordinates: false
                        }
                    });
                }
            } else {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'City coordinates not found.',
                    data: {
                        cityCoordinates: false
                    }
                });
            }
        } else {
            throw { msgCode: 4007 };
        }
    }).catch(err => {
        return next({ msgCode: err.msgCode || 4010 });
    });

};

module.exports = {
    addCity,
    editCity,
    detailCity,
    getCities,
    addCityCustom,
    fetchCityCoordinates
};