const passport = require('passport'),
    randomstring = require('randomstring'),
    LocalStrategy = require('passport-local').Strategy,
    FacebookTokenStrategy = require('passport-facebook-token'),
    mongoose = require('mongoose'),
    accounts = mongoose.model('accounts'),
    // userHelper = require('../app/modules/accounts/controller/helpers/user_accounts.helper'),
    logController = require('../app/modules/logger/controller/logging.controller');



// Local Login Strategy
passport.use('user', new LocalStrategy({
    usernameField: 'email',
    passwordField: 'password',
}, (username, password, done) => {
    accounts.findOne({
        email: username.toLowerCase()
    }, (err, user) => {
        if (err) {
            return done(err);
        }
        if (!user) {
            return done(null, false, {
                msgCode: '0001'
            });
        }

        if (user.isArchived || user.isArchived === 1) {
            return done(null, false, {
                msgCode: '0006'
            });
        }

        if (user.userData.isBlocked || user.userData.isBlocked === true || user.userData.isBlocked === 1) {
            return done(null, false, {
                msgCode: '0005'
            });
        }

        user.comparePassword(password, 'user', (err, isMatch) => {
            if (err) {
                return done(err);
            }
            if (!isMatch) {
                return done(null, false, {
                    msgCode: '0002'
                });
            }
            return done(null, user);
        });
    });
}));

passport.use('sp', new LocalStrategy({
    usernameField: 'email',
    passwordField: 'password',
}, (username, password, done) => {
    accounts.findOne({
        email: username.toLowerCase()
    }, (err, user) => {
        if (err) {
            return done(err);
        }
        if (!user) {
            return done(null, false, {
                msgCode: '0001'
            });
        }

        if (user.isArchived || user.isArchived === 1) {
            return done(null, false, {
                msgCode: '0006'
            });
        }

        if (user.spData.isBlocked || user.spData.isBlocked === true || user.spData.isBlocked === 1) {
            return done(null, false, {
                msgCode: '0005'
            });
        }

        user.comparePassword(password, 'sp', (err, isMatch) => {
            if (err) {
                return done(err);
            }
            if (!isMatch) {
                return done(null, false, {
                    msgCode: '0002'
                });
            }
            return done(null, user);
        });
    });
}));

passport.use('admin', new LocalStrategy({
    usernameField: 'email',
    passwordField: 'password',
}, (username, password, done) => {
    accounts.findOne({
        email: username.toLowerCase()
    }, (err, user) => {
        if (err) {
            return done(err);
        }
        if (!user) {
            return done(null, false, {
                msgCode: '0001'
            });
        }
        user.comparePassword(password, 'admin', (err, isMatch) => {
            if (err) {
                return done(err);
            }
            if (!isMatch) {
                return done(null, false, {
                    msgCode: '0002'
                });
            }
            return done(null, user);
        });
    });
}));

passport.use('merchant', new LocalStrategy({
    usernameField: 'email',
    passwordField: 'password',
}, (username, password, done) => {
    accounts.findOne({
        email: username.toLowerCase()
    }, (err, user) => {
        if (err) {
            return done(err);
        }
        if (!user) {
            return done(null, false, {
                msgCode: '0001'
            });
        }
        user.comparePassword(password, 'merchant', (err, isMatch) => {
            if (err) {
                return done(err);
            }
            if (!isMatch) {
                return done(null, false, {
                    msgCode: '0002'
                });
            }
            return done(null, user);
        });
    });
}));

// Facebook Login Strategy
passport.use(new FacebookTokenStrategy({
    clientID: config.facebook.clientId,
    clientSecret: config.facebook.clientSecret,
    profileFields: ['emails', 'name', 'id', 'photos'],
    passReqToCallback: true
}, (req, token, refreshToken, profile, done) => {
    if (!profile.id) {
        return done({
            msgCode: 30010
        });
    }
    // let filter = { 'userData.facebookId': profile.id };
    let userObj = {
            isUser: true,
            'userData.facebookId': profile.id,
            'userData.facebookToken': token,
            'userData.firstName': profile.name.givenName,
            'userData.lastName': profile.name.familyName,
            'userData.isFacebookAccount': true,
            'userData.phoneNumber': '',
            'userData.deviceType': req.body.deviceType,
            'userData.deviceToken': req.body.deviceToken,
            'userData.profileImage': profile.photos[0].value,
            'userData.facebookPasswordUpdate': true
        },
        userEmail = '';

    if (profile.emails[0].value) {
        userEmail = profile.emails[0].value.toLowerCase();
        let filter = {};
        return accounts.findOne({
            email: userEmail
        }, (err, user) => {
            if (err) {
                logController.createLog('error', 'high', 'Error in facebook signup/login.', 'user', '', {
                    err
                }, req.clientIp);
                return done({
                    msgCode: 30011
                });
            }

            if (user) {
                if (user.isUser) {
                    if (!user.userData) {
                        return done({
                            msgCode: 30011
                        });
                    }

                    if (user.userData.isFacebookAccount) {
                        return done(null, user);
                    } else {
                        filter = {
                            _id: user._id
                        };
                        userObj = {
                            'userData.facebookId': profile.id,
                            'userData.facebookToken': token,
                            'userData.isFacebookAccount': true
                        };
                    }
                } else {
                    filter = {
                        email: userEmail
                    };
                }
            } else {
                filter = {
                    email: userEmail
                };
            }

            return accounts.findOneAndUpdate(filter, {
                $set: userObj
            }, {
                upsert: true,
                new: true,
                setDefaultsOnInsert: true
            }, (err, updateUser) => {
                if (err) {
                    logController.createLog('error', 'high', 'Error in facebook signup/login.', 'user', '', {
                        err
                    }, req.clientIp);
                    return done({
                        msgCode: 30011
                    });
                }

                return done(null, updateUser);
            });
        });
    } else {
        userEmail = (randomstring.generate(7) + '@dummy.com').toLowerCase();

        return accounts.findOne({
            'userData.facebookId': profile.id
        }, (err, user) => {
            if (err)
                return done({
                    msgCode: 30011
                });
            if (user) {
                return done(null, user);
            } else {
                Object.assign(userObj, {
                    'userData.facebookEmailUpdate': true
                });
            }

            return accounts.findOneAndUpdate({
                email: userEmail
            }, userObj, {
                upsert: true,
                new: true,
                setDefaultsOnInsert: true
            }).then(userCreated => {
                if (userCreated) {
                    return done(null, userCreated);
                } else {
                    return done({
                        msgCode: 30011
                    });
                }
            }).catch(err => {
                logController.createLog('error', 'high', 'Error in facebook signup/login.', 'user', '', {
                    err
                }, req.clientIp);
                return next({
                    msgCode: 30011
                });
            });
        }).catch(err => {
            logController.createLog('error', 'high', 'Error in facebook signup/login.', 'user', '', {
                err
            }, req.clientIp);
            return next({
                msgCode: 30011
            });
        });
    }
}));

// passport.use(new FacebookTokenStrategy({
//     clientID: config.facebook.clientId,
//     clientSecret: config.facebook.clientSecret,
//     profileFields: ['emails', 'name', 'id', 'photos'],
//     passReqToCallback: true
// }, async (req, token, refreshToken, profile, done) => {
//     try {
//         if (!profile || !profile.id) {
//             return done(null, false, { msgCode: 30010 });
//         }

//         const email = profile.emails?.[0]?.value?.toLowerCase();
//         const facebookId = profile.id;

//         let user = null;

//         if (email) {
//             user = await accounts.findOne({ email });
//         } else {
//             user = await accounts.findOne({ 'userData.facebookId': facebookId });
//         }

//         if (user) {
//             // Existing user
//             if (!user.userData) {
//                 return done(null, false, { msgCode: 30011 });
//             }

//             // Already FB user
//             if (user.userData.isFacebookAccount) {
//                 return done(null, user);
//             }

//             // Convert normal user → FB user
//             user.userData.facebookId = facebookId;
//             user.userData.facebookToken = token;
//             user.userData.isFacebookAccount = true;

//             await user.save();
//             return done(null, user);
//         }

//         // New user
//         const newUser = await accounts.create({
//             email: email || `${randomstring.generate(7)}@dummy.com`,
//             isUser: true,
//             userData: {
//                 facebookId,
//                 facebookToken: token,
//                 firstName: profile.name?.givenName,
//                 lastName: profile.name?.familyName,
//                 profileImage: profile.photos?.[0]?.value,
//                 isFacebookAccount: true,
//                 deviceType: req.body.deviceType,
//                 deviceToken: req.body.deviceToken,
//             }
//         });

//         return done(null, newUser);

//     } catch (err) {
//         logController.createLog(
//             'error',
//             'high',
//             'Error in Facebook login',
//             'user',
//             '',
//             { err },
//             req.clientIp
//         );

//         return done(err); // REAL server error
//     }
// }));



passport.serializeUser((user, done) => {
    done(null, user._id);
});

passport.deserializeUser((_id, done) => {
    accounts.findById(_id, (err, user) => {
        if (err || !user) {
            done(err, null);
        } else {
            done(err, {
                _id: user._id,
                email: user.email,
                userData: user.userData,
                spData: user.spData,
                adminData: user.adminData,
                merchantData: user.merchantData
            });
        }
    });
});

// passport middleware
passport.isAuthenticated = (req, res, next) => {
    if (req.isAuthenticated()) {
        return next();
    }
    return next({
        msgCode: '0003'
    });
};
passport.isAuthenticatedAdmin = (req, res, next) => {
    if (req.isAuthenticated()) {
        return next();
    }

    return res.json({
        success: 0,
        response: 401,
        message: 'User is not authenticated.',
        data: {},
    });
};


passport.isAuthorized = userType => {
    return (req, res, next) => {
        let sessionId = req.sessionID;

        if (Array.isArray(userType)) {
            let hasPermission = false,
                isUserUnAuthenticated = false,
                msgCode = '0004';
            userType.forEach((type) => {
                if (type === 'user' && req.user.userData.sessionId === sessionId) {
                    hasPermission = true;
                } else if (type === 'sp' && req.user.spData.sessionId === sessionId) {
                    hasPermission = true;
                } else if (type === 'admin') {
                    if (req.user.adminData.sessionId === sessionId) {
                        hasPermission = true;
                    } else {
                        if (Array.isArray(req.user.merchantData.sessions) && req.user.merchantData.sessions.find(o => o.sessionId === req.sessionID)) {
                            isUserUnAuthenticated = true;
                        }
                    }
                } else if (type === 'merchant') {
                    if (Array.isArray(req.user.merchantData.sessions) && req.user.merchantData.sessions.find(o => o.sessionId === req.sessionID)) {
                        hasPermission = true;
                    } else {
                        if (req.user.adminData.sessionId === sessionId) {
                            isUserUnAuthenticated = true;
                        }
                    }
                }
            });

            if (hasPermission) {
                return next();
            } else {
                if (isUserUnAuthenticated) {
                    return res.json({
                        success: 0,
                        response: 401,
                        message: 'User is not authenticated.',
                        data: {}
                    });
                } else {
                    if (type == 'user') {
                        return res.status(401).send({
                            success: 0,
                            response: 401,
                            message: 'User is not authenticated.',
                            data: {}
                        });
                    } else {
                        return next({
                            msgCode: msgCode
                        });
                    }
                }
            }

        } else {
            if (userType === 'user') {
                if (req.user.userData.sessionId === sessionId) {
                    return next();
                } else {

                    return res.status(401).send({
                        success: 0,
                        response: 401,
                        message: 'User is not authenticated.',
                        data: {}
                    });
                    // } else {
                    //     return next({
                    //         msgCode: '0004'
                    //     });
                    // }
                }
            } else if (userType === 'sp') {
                if (req.user.spData.sessionId === sessionId) {
                    return next();
                } else {
                    return next({
                        msgCode: '0004'
                    });
                }
            } else if (userType === 'admin') {
                if (req.user.adminData.sessionId === sessionId) {
                    return next();
                } else {
                    if (Array.isArray(req.user.merchantData.sessions) && req.user.merchantData.sessions.find(o => o.sessionId === req.sessionID)) {
                        return res.json({
                            success: 0,
                            response: 401,
                            message: 'User is not authenticated.',
                            data: {}
                        });
                    }

                    return next({
                        msgCode: '0004'
                    });
                }
            } else if (userType === 'merchant') {
                if (Array.isArray(req.user.merchantData.sessions) && req.user.merchantData.sessions.find(o => o.sessionId === req.sessionID)) {
                    return next();
                } else {
                    if (req.user.adminData.sessionId === sessionId) {
                        return res.json({
                            success: 0,
                            response: 401,
                            message: 'User is not authenticated.',
                            data: {}
                        });
                    }

                    return next({
                        msgCode: '0004'
                    });
                }
            }

            return next({
                msgCode: '0004'
            });
        }
    };
};

passport.differentiateUserType = (req, res, next) => {
    if (req.user) {
        let sessionId = req.sessionID;
        if (req.user.userData && req.user.userData.sessionId === sessionId) {
            req.user.spData = {};
            req.user.merchantData = {};
            req.user.adminData = {};
            req.user.userType = 'user';
        } else if (req.user.spData && req.user.spData.sessionId === sessionId) {
            req.user.userData = {};
            req.user.merchantData = {};
            req.user.adminData = {};
            req.user.userType = 'sp';
        } else if (req.user.adminData && req.user.adminData.sessionId === sessionId) {
            req.user.userData = {};
            req.user.spData = {};
            req.user.merchantData = {};
            req.user.userType = 'admin';
        } else if (Array.isArray(req.user.merchantData.sessions) && req.user.merchantData.sessions.find(o => o.sessionId === req.sessionID)) {
            req.user.userData = {};
            req.user.spData = {};
            req.user.adminData = {};
            req.user.userType = 'merchant';
        }

        return next();
    } else {
        return res.json({
            success: 0,
            response: 401,
            message: 'User is not authenticated.',
            data: {}
        });
    }
};

module.exports = passport;