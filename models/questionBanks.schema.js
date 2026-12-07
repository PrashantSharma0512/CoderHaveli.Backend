module.exports = (mongoose) => {
    const schema = new mongoose.Schema({
        legacyId: { type: String, trim: true, index: true },
        question: { type: String, required: true, trim: true },
        options: {
            type: [String],
            required: true,
            validate: [(v) => Array.isArray(v) && v.length >= 2, 'At least 2 options are required'],
        },
        correctIndex: { type: Number, required: true, min: 0 },
        explanation: { type: String, default: '' },
        category: { type: String, trim: true, default: 'General', index: true },
        tags: { type: [String], default: [], index: true },
        difficulty: {
            type: String,
            enum: ['easy', 'medium', 'hard'],
            default: 'medium',
        },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        isDeleted: { type: Boolean, default: false, index: true },
        createdAt: { type: Date, default: Date.now },
        modifiedAt: { type: Date, default: Date.now },
    });

    schema.index({ question: 'text', category: 'text', tags: 'text' });
    return mongoose.model('QuestionBank', schema, 'questionbanks');
};

