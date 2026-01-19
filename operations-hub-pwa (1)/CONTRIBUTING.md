# Contributing to Operations Hub

Thank you for your interest in contributing to Operations Hub! This document provides guidelines for contributing to the project.

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/yourusername/operations-hub-pwa.git`
3. Create a branch: `git checkout -b feature/your-feature-name`
4. Make your changes
5. Test thoroughly
6. Commit with clear messages: `git commit -m "Add feature: description"`
7. Push to your fork: `git push origin feature/your-feature-name`
8. Create a Pull Request

## Development Setup

```bash
# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Set up database
psql -U postgres -f database-schema.sql

# Start development server
npm run dev
```

## Code Style

- Use ESLint for JavaScript linting
- Follow React best practices
- Write clear, descriptive variable names
- Add comments for complex logic
- Keep functions small and focused

## Testing

- Write unit tests for new features
- Ensure all existing tests pass
- Test on multiple browsers
- Test mobile responsiveness

## Pull Request Guidelines

- Provide clear description of changes
- Reference related issues
- Include screenshots for UI changes
- Ensure CI/CD checks pass
- Request review from maintainers

## Feature Requests

- Open an issue with detailed description
- Explain use case and benefits
- Include mockups if applicable

## Bug Reports

- Check existing issues first
- Provide clear reproduction steps
- Include environment details
- Add error messages and logs

## Questions?

Open an issue with the "question" label or contact the maintainers.

Thank you for contributing!