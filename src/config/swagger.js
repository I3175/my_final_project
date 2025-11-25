const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'TaskMaster API',
      version: '1.0.0',
      description: 'Task Management System - Complete API Documentation',
      contact: {
        name: 'TaskMaster Support',
        email: 'support@taskmaster.com'
      }
    },
    servers: [
      {
        url: `http://localhost:${process.env.PORT || 3000}`,
        description: 'Development server'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Enter JWT token'
        }
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            email: { type: 'string', format: 'email' },
            type: { type: 'string', enum: ['client', 'worker', 'admin'] },
            full_name: { type: 'string' },
            phone: { type: 'string' },
            avatar: { type: 'string' },
            bio: { type: 'string' },
            address: { type: 'string' },
            rating: { type: 'number', format: 'float' },
            total_reviews: { type: 'integer' },
            balance: { type: 'number', format: 'float' },
            is_verified: { type: 'boolean' },
            is_active: { type: 'boolean' },
            created_at: { type: 'string', format: 'date-time' },
            updated_at: { type: 'string', format: 'date-time' }
          }
        },
        Error: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            message: { type: 'string' },
            errors: { type: 'array', items: { type: 'object' } }
          }
        }
      }
    },
    tags: [
      { name: 'Authentication', description: 'Auth endpoints' },
      { name: 'Client', description: 'Client operations' },
      { name: 'Worker', description: 'Worker operations' },
      { name: 'Admin', description: 'Admin operations' }
    ]
  },
  apis: ['./src/routes/*.js', './src/controllers/**/*.js']
};

const specs = swaggerJsdoc(options);

module.exports = {
  serve: swaggerUi.serve,
  setup: swaggerUi.setup(specs, {
    customCss: '.swagger-ui .topbar { display: none }',
    customSiteTitle: 'TaskMaster API Docs'
  })
};