# System infrastructure

Here's a comprehensive checklist covering what a professional web server / web application setup typically needs — from technical infrastructure to team roles.

## 1. Server & Infrastructure
- **OS & hardening**: Linux (Ubuntu/CentOS/Debian) with minimal installed packages, regular patching
- **Web server software**: Nginx/Apache (reverse proxy), or managed (AWS/GCP/Azure, Vercel, etc.)
- **HTTPS/SSL/TLS**: valid certificates (Let's Encrypt or paid CA), auto-renewal, TLS 1.2+/1.3 only
- **Domain & DNS**: proper A/CNAME/MX records, DNSSEC, CDN (Cloudflare, Fastly)
- **Load balancing**: for traffic distribution across multiple servers
- **Firewall**: iptables/ufw, security groups, WAF (Web Application Firewall)
- **Containerization**: Docker/Kubernetes for scalability and consistency

## 2. Pages / Frontend Essentials
- **index.html / homepage**
- **404 / 500 error pages** (custom, user-friendly)
- **robots.txt** and **sitemap.xml**
- **favicon.ico**
- **About, Contact, Privacy Policy, Terms of Service** pages
- **Responsive design** (mobile-first)
- **Accessibility (WCAG compliance)**
- **SEO basics**: meta tags, Open Graph tags, structured data

## 3. Backend / Application
- **RESTful or GraphQL API design** with clear versioning (e.g. `/api/v1/`)
- **Authentication & authorization**: JWT/OAuth2/session-based, RBAC
- **Input validation & sanitization** (prevent SQL injection, XSS)
- **Rate limiting & throttling**
- **Error handling & logging** (structured logs)
- **Environment configs**: separate dev/staging/production with `.env` files (never committed to git)

## 4. Database Design
- **Schema design**: normalization (up to 3NF typically), or intentional denormalization for performance
- **Primary/foreign keys, indexes** on frequently queried columns
- **Data types** chosen precisely (avoid over-sized VARCHARs, etc.)
- **Migrations**: version-controlled schema changes (Flyway, Alembic, Prisma Migrate)
- **Backups**: automated, tested restore procedures
- **Replication**: master-slave or multi-region for availability
- **Connection pooling**
- **Encryption**: at rest and in transit for sensitive data

## 5. Security
- **HTTPS everywhere**, HSTS headers
- **CORS policy** properly configured
- **Secrets management**: Vault, AWS Secrets Manager (not hardcoded)
- **Dependency scanning**: for vulnerable packages (npm audit, Snyk, Dependabot)
- **Penetration testing / security audits**
- **GDPR/CCPA compliance** if handling user data
- **Two-factor authentication** for admin access

## 6. DevOps / CI-CD
- **Version control**: Git with branching strategy (GitFlow, trunk-based)
- **CI/CD pipeline**: automated testing, build, deploy (GitHub Actions, GitLab CI, Jenkins)
- **Automated testing**: unit, integration, end-to-end (Jest, Cypress, Selenium)
- **Staging environment** mirroring production before deploy
- **Rollback strategy** in case of failed deploys
- **Infrastructure as Code**: Terraform, Ansible

## 7. Monitoring & Observability
- **Uptime monitoring** (Pingdom, UptimeRobot)
- **Application performance monitoring** (New Relic, Datadog)
- **Error tracking** (Sentry)
- **Log aggregation** (ELK stack, CloudWatch)
- **Alerting** for critical failures

## 8. Performance
- **Caching**: browser, CDN, server-side (Redis/Memcached)
- **Image/asset optimization**, lazy loading
- **Minification/bundling** of JS/CSS
- **Database query optimization**
- **Load testing** (JMeter, k6)

## 9. Backup & Disaster Recovery
- **Automated daily/weekly backups**
- **Off-site/cloud backup storage**
- **Documented recovery plan** with RTO/RPO targets
- **Regular restore drills**

## 10. Documentation
- **README** for the codebase
- **API documentation** (Swagger/OpenAPI)
- **Architecture diagrams**
- **Onboarding docs** for new developers
- **Runbooks** for common incidents

## 11. Team / Organizational Roles
This depends on company size, but a typical structure includes:
- **CTO**: overall technical vision, architecture decisions, tech stack strategy
- **Engineering Manager / Tech Lead**: day-to-day team leadership
- **Backend Developers**
- **Frontend Developers**
- **DevOps/SRE Engineer**: infrastructure, deployment, monitoring
- **Database Administrator (DBA)**: for larger scale systems
- **QA/Test Engineer**
- **Security Engineer**: for compliance-heavy or large-scale products
- **Product Manager**: bridges business needs and technical execution
- **UI/UX Designer**

## 12. Legal / Compliance
- **Terms of Service & Privacy Policy** (legally reviewed)
- **Cookie consent** (GDPR)
- **Data retention policy**
- **Accessibility compliance** (ADA, WCAG)
