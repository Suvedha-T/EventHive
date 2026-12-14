const Event = require('../models/Event');
const Department = require('../models/Department');
const {
  extractFiltersFromQuery,
  generateGroundedRecommendation,
} = require('../services/geminiService');
const { escapeRegex } = require('../utils/regexHelper');

/**
 * POST /api/ai/discover
 * Natural language event discovery powered by Gemini + grounded strictly in MongoDB approved events
 */
const discoverEventsWithAI = async (req, res, next) => {
  try {
    const { query } = req.body;
    const departments = await Department.find({ isActive: true }).select('name code');

    const userContext = {
      departmentId: req.user.department?._id || req.user.department || null,
      departmentCode: req.user.department?.code || null,
      year: req.user.year || null,
    };

    let filters;
    try {
      filters = await extractFiltersFromQuery({
        query: query.trim(),
        departments,
        userContext,
      });
    } catch (aiError) {
      if (aiError.code === 'GEMINI_NOT_CONFIGURED') {
        return res.status(503).json({
          success: false,
          message:
            'AI Event Finder is currently unavailable because GEMINI_API_KEY is not configured on the server.',
        });
      }
      if (process.env.NODE_ENV !== 'test') {
        console.error('[Gemini Filter Extraction Error]', aiError.message);
      }
      return res.status(502).json({
        success: false,
        message:
          'Unable to process your query with the AI assistant right now. Please try again or use Explore Events filters.',
      });
    }

    // Build validated MongoDB query (strictly approved & active events)
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const mongoQuery = {
      status: 'Approved',
      isActive: true,
      eventDate: { $gte: filters.startDate || startOfToday },
    };

    if (filters.endDate) {
      mongoQuery.eventDate.$lte = filters.endDate;
    }
    if (filters.category) {
      mongoQuery.category = filters.category;
    }
    if (filters.eventScope) {
      mongoQuery.eventScope = filters.eventScope;
    }
    if (filters.isFree === true) {
      mongoQuery.registrationFee = 0;
    } else if (filters.isFree === false) {
      mongoQuery.registrationFee = { $gt: 0 };
    }

    if (filters.departmentIds.length > 0) {
      mongoQuery.department = { $in: filters.departmentIds };
    } else if (filters.excludeDepartmentId) {
      mongoQuery.department = { $ne: filters.excludeDepartmentId };
    }

    if (filters.eligibleYear) {
      mongoQuery.$and = [
        ...(mongoQuery.$and || []),
        {
          $or: [
            { eligibleYears: { $size: 0 } },
            { eligibleYears: filters.eligibleYear },
          ],
        },
      ];
    }

    if (filters.keywords.length > 0) {
      const keywordOrs = filters.keywords.flatMap((kw) => {
        const rx = new RegExp(escapeRegex(kw), 'i');
        return [
          { title: rx },
          { description: rx },
          { category: rx },
          { eligibilityCriteria: rx },
        ];
      });
      mongoQuery.$and = [...(mongoQuery.$and || []), { $or: keywordOrs }];
    }

    let events = await Event.find(mongoQuery)
      .populate('department', 'name code')
      .populate('organizer', 'name email')
      .sort({ eventDate: 1 })
      .limit(10);

    // If strict keyword+category combo yielded 0 results, relax keywords only while keeping hard constraints
    if (events.length === 0 && filters.keywords.length > 0 && filters.category) {
      const relaxedQuery = { ...mongoQuery };
      delete relaxedQuery.$and;
      if (filters.eligibleYear) {
        relaxedQuery.$or = [
          { eligibleYears: { $size: 0 } },
          { eligibleYears: filters.eligibleYear },
        ];
      }
      events = await Event.find(relaxedQuery)
        .populate('department', 'name code')
        .populate('organizer', 'name email')
        .sort({ eventDate: 1 })
        .limit(8);
    }

    let reply;
    try {
      reply = await generateGroundedRecommendation({
        query: query.trim(),
        events,
        userContext,
      });
    } catch (aiReplyErr) {
      if (process.env.NODE_ENV !== 'test') {
        console.error('[Gemini Recommendation Error]', aiReplyErr.message);
      }
      reply =
        events.length > 0
          ? `Found ${events.length} approved event(s) matching your search criteria:`
          : 'No matching approved events were found for your query.';
    }

    res.status(200).json({
      success: true,
      reply,
      filtersApplied: filters,
      events,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { discoverEventsWithAI };
