module.exports = (mongoose) => {
    const quizQuestionSchema = new mongoose.Schema(
        {
            id: { type: String, required: true },
            question: { type: String, required: true },
            options: {
                type: [String],
                required: true,
                validate: [(v) => Array.isArray(v) && v.length >= 2, 'At least 2 options are required'],
            },
            correctIndex: { type: Number, required: true },
            explanation: { type: String, default: '' },
        },
        { _id: false }
    );

    const diagramNodeSchema = new mongoose.Schema(
        {
            id: { type: String, required: true },
            label: { type: String, required: true },
            sublabel: { type: String },
            variant: {
                type: String,
                enum: ['primary', 'secondary', 'accent', 'success', 'warning'],
                default: 'secondary',
            },
        },
        { _id: false }
    );

    const topicDiagramSchema = new mongoose.Schema(
        {
            title: { type: String, required: true },
            type: { type: String, enum: ['flowchart', 'architecture'], required: true },
            direction: { type: String, enum: ['horizontal', 'vertical'], default: 'horizontal' },
            caption: { type: String },
            nodes: { type: [diagramNodeSchema], default: undefined },
            layers: {
                type: [
                    {
                        layerName: { type: String, required: true },
                        items: { type: [diagramNodeSchema], default: [] },
                    },
                ],
                default: undefined,
            },
        },
        { _id: false }
    );

    const textSectionSchema = new mongoose.Schema(
        {
            heading: { type: String, required: true },
            paragraphs: { type: [String], default: [] },
            bulletPoints: { type: [String], default: undefined },
            codeBlock: {
                language: { type: String },
                title: { type: String },
                code: { type: String },
            },
            callout: {
                title: { type: String },
                body: { type: String },
            },
        },
        { _id: false }
    );

    return mongoose.model(
        'Course',
        new mongoose.Schema({
            type: {
                type: String,
                enum: ['course', 'tutorial'],
                required: true
            },
            courseFormat: {
                type: String,
                enum: ['video', 'text'],
                default: 'video'
            },
            isTextBased: {
                type: Boolean,
                default: false
            },
            title: { type: String, required: true },
            description: { type: String, required: true },
            about: { type: String },
            duration: String,
            whatYouWillLearn: [{ type: String }],
            requirements: [{ type: String }],
            courseIncludes: [{ type: String }],
            price: { type: Number, default: null },
            originalPrice: { type: Number, default: null },
            image: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Image' },
            instructor: { type: mongoose.Schema.Types.ObjectId, ref: 'Instructor' },
            category: { type: String, trim: true, default: 'General' },
            lessons: [{
                title: String,
                content: String,
                videoUrl: String,
                description: String,
                duration: String,
                sections: { type: [textSectionSchema], default: [] },
                diagrams: { type: [topicDiagramSchema], default: [] },
                quiz: { type: [quizQuestionSchema], default: [] }
            }],
            createdAt: { type: Date, default: Date.now },
            modifiedAt: { type: Date, default: Date.now },
            isDeleted: { type: Boolean, default: false }
        }).index(
            { category: 1 },
            {
                partialFilterExpression: { isDeleted: false }
            }
        ).index(
            { type: 1, isDeleted: 1 }
        )
    );
};
