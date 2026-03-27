import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as FacebookStrategy } from 'passport-facebook';
import { Strategy as TwitterStrategy } from 'passport-twitter';
import { Strategy as GitHubStrategy } from 'passport-github2';
import * as userModel from '../models/user.model.js';

function createOAuthCallback(providerName, defaultDisplayName) {
  return async (accessToken, refreshToken, profile, done) => {
    try {
      // 1. Tìm user theo OAuth provider
      let user = await userModel.findByOAuthProvider(providerName, profile.id);
      if (user) return done(null, user);

      // 2. Tìm theo email
      const email = profile.emails && profile.emails[0] ? profile.emails[0].value : null;
      if (email) {
        user = await userModel.findByEmail(email);
        if (user) {
          await userModel.addOAuthProvider(user.id, providerName, profile.id);
          return done(null, user);
        }
      }

      // 3. Tạo user mới
      const newUser = await userModel.add({
        email: email || `${providerName}_${profile.id}@oauth.local`,
        fullname: profile.displayName || profile.username || defaultDisplayName,
        password_hash: null,
        address: '',
        role: 'bidder',
        email_verified: true,
        oauth_provider: providerName,
        oauth_id: profile.id
      });
      done(null, newUser);
    } catch (error) {
      done(error, null);
    }
  };
}
// Serialize user vào session
passport.serializeUser((user, done) => {
  done(null, user.id);
});

// Deserialize user từ session
passport.deserializeUser(async (id, done) => {
  try {
    const user = await userModel.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

// ===================== GOOGLE STRATEGY =====================
passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:3005/account/auth/google/callback'
}, createOAuthCallback('google', 'Google User')));

// ===================== FACEBOOK STRATEGY =====================
passport.use(new FacebookStrategy({
  clientID: process.env.FACEBOOK_APP_ID,
  clientSecret: process.env.FACEBOOK_APP_SECRET,
  callbackURL: process.env.FACEBOOK_CALLBACK_URL || 'http://localhost:3005/account/auth/facebook/callback',
  profileFields: ['id', 'displayName', 'name', 'emails'],
  enableProof: true
}, createOAuthCallback('facebook', 'Facebook User')));

// ===================== TWITTER STRATEGY =====================
// DISABLED: Twitter API requires paid subscription ($100/month) for OAuth
// Free tier does not support OAuth since February 2023
/*
passport.use(new TwitterStrategy({
  consumerKey: process.env.TWITTER_CONSUMER_KEY,
  consumerSecret: process.env.TWITTER_CONSUMER_SECRET,
  callbackURL: process.env.TWITTER_CALLBACK_URL || 'http://localhost:3005/account/auth/twitter/callback',
  includeEmail: true
},
async (token, tokenSecret, profile, done) => {
  try {
    let user = await userModel.findByOAuthProvider('twitter', profile.id);
    
    if (user) {
      return done(null, user);
    }
    
    const email = profile.emails && profile.emails[0] ? profile.emails[0].value : null;
    if (email) {
      user = await userModel.findByEmail(email);
      if (user) {
        await userModel.addOAuthProvider(user.id, 'twitter', profile.id);
        return done(null, user);
      }
    }
    
    const newUser = await userModel.add({
      email: email || `twitter_${profile.id}@oauth.local`,
      fullname: profile.displayName || profile.username || 'Twitter User',
      password_hash: null,      address: '',      role: 'bidder',
      email_verified: true,
      oauth_provider: 'twitter',
      oauth_id: profile.id
    });
    
    done(null, newUser);
  } catch (error) {
    done(error, null);
  }
}));
*/

// ===================== GITHUB STRATEGY =====================
passport.use(new GitHubStrategy({
  clientID: process.env.GITHUB_CLIENT_ID,
  clientSecret: process.env.GITHUB_CLIENT_SECRET,
  callbackURL: process.env.GITHUB_CALLBACK_URL || 'http://localhost:3005/account/auth/github/callback'
}, createOAuthCallback('github', 'GitHub User')));

export default passport;
