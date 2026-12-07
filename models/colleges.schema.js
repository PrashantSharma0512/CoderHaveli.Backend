module.exports = (mongoose) => {
    const collegeSchema = new mongoose.Schema({
        name: {
            type: String,
            required: [true, 'College name is required'],
            trim: true
        },
        code: {
            type: String,
            required: [true, 'College code is required'],
            unique: true,
            uppercase: true,
            trim: true,
            index: true
        },
        emailDomains: {
            type: [String],
            default: []
        },
        city: {
            type: String,
            trim: true,
            default: ''
        },
        isActive: {
            type: Boolean,
            default: true,
            index: true
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        }
    }, {
        timestamps: true
    });

    return mongoose.model('College', collegeSchema);
};

