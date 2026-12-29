import type { ResumeData } from "@/types/content";

export const resume: ResumeData = {
  profile: "Self-taught. Frontend architecture and web performance; I automate the rest.",
  experience: [
    {
      name: "UST España & LATAM",
      url: "https://www.ust.com/",
      location: "Madrid (remote)",
      dates: "Dec 2024 - Present",
      desc: "",
      roles: [
        {
          title: "Frontend Architecture",
          current: true,
          dates: "Feb 2026 - Present",
          desc: "Frontend architecture for a national editorial group: advertising performance, observability with New Relic and configuration-driven election coverage.",
          extendedDesc: `Frontend architecture at UST for a national editorial group. Definition of the performance strategy and measurement criteria for the client-side advertising and consent stack, with responsibility for diagnosing Core Web Vitals in production, for applied research into new areas and for the group's election coverage platform.<br/><br/>
      Building a reproducible performance laboratory on top of the in-house advertising library: instrumented builds that change no behaviour, one isolated variable per experiment, consent validation before the auction and long-task trace capture with Playwright. Priorities come from measured evidence and are ordered by a performance PRD and a research backlog. Along the same lines, auditing and removing unnecessary preloads across the group's titles, in step with the Service Worker caching strategy, so the browser does not download ahead of time resources the page does not need.<br/><br/>
      Full refactor of the election coverage frontend: from a per-campaign implementation to a configuration-driven platform with reusable election profiles, boot-time configuration validation and per-request context resolution. Routes, years and features become data, and code inherited from previous campaigns is retired. Milestone: a new campaign is resolved by replacing configuration entries, while the test suite rejects literals from past campaigns and verifies that every configured URL and module responds.<br/><br/>
      Observability in New Relic for the advertising and editorial stack: per-title alert policies and NRQL conditions provisioned with Terraform, synthetic monitors for advertising, sitemap, robots, structured data and subscriber flow, and tracking dashboards. Design of the pre-consent cookie monitor and analysis of tracking-ratio incidents segmented by identity context and consent state. Research into new areas: evaluation of ad-blocker detection alternatives against the ad provider's solution, with the conclusion that it should not be replaced; a yield-to-main proof of concept to reduce main-thread blocking during initialisation; and an audit of third parties loaded before consent.<br/><br/>
      Main programming languages: JavaScript/TypeScript (Node.js) and Bash Scripting.<br/>
      Main tools and platforms: Webpack, Playwright, Chrome DevTools Protocol, New Relic (NRQL, Synthetics, Terraform), Prebid, Google Ad Manager.<br/>
      Work pillars: performance and Core Web Vitals, observability, applied research and decision documentation.`,
          stack: ["TypeScript", "Webpack", "Playwright", "New Relic", "Terraform", "Prebid"],
        },
        {
          title: "Automation & Platforms",
          dates: "Dec 2024 - Jan 2026",
          desc: "Operations automation with StackStorm and Dolphin. PagerDuty and MQTT integrations for incident response.",
          extendedDesc: `Automation of operational and platform processes using StackStorm and Dolphin engines, aimed at transforming manual and repetitive tasks into orchestrated, auditable, and easily scalable workflows. Design and development of automation primarily in Python (typed) and Bash Scripting, with a strong focus on reliability, traceability, and reducing response times to incidents.<br/><br/>
      Deep integration with the PagerDuty API to orchestrate webhooks, retrieve statistics and operational metrics, and feed dashboards and alert flows that enable near real-time decision-making. Creation of event-driven automation by subscribing to MQTT server topics, so that certain infrastructure changes trigger corrective or preventive actions without human intervention.<br/><br/>
      Detailed documentation of processes and automation flows, defining standards, best practices, and conventions so that other teams can understand, reuse, and extend the work done. Implementation of comprehensive unit test batteries in complex, critical, and high-impact scripts, following a philosophy very close to TDD whenever possible: the more automated and tested, the better everyone sleeps.<br/><br/>
      Daily work in close collaboration with development and systems teams, seeking automation not just as "writing scripts," but as a way to align how processes are designed, monitored, and how incidents are handled. The goal: fewer manual tasks, fewer human errors, and more time for teams to dedicate their energy to adding value rather than firefighting.<br/><br/>
      Main programming languages: Python (typed) and Bash Scripting.<br/>
      Main tools and platforms: StackStorm, Dolphin, PagerDuty (API), MQTT, Linux.<br/>
      Work pillars: automation, observability, testing, and documentation.`,
          stack: ["Python", "Bash", "StackStorm", "Dolphin", "PagerDuty API", "MQTT", "Linux"],
        },
      ],
    },
    {
      name: "Glue Digital",
      stack: ["TypeScript", "NestJS", "FastAPI", "MongoDB", "Elasticsearch", "Kafka", "PHP", "React"],
      url: "https://glue.digital",
      location: "Vigo (remote)",
      role: "Full Stack Developer",
      dates: "Apr 2024 - Dec 2024",
      desc: "REST/OpenAPI backends in NestJS and FastAPI. Kafka producers and consumers connect 11 microservices.",
      extendedDesc: `Maintenance and creation of API backends both in Typescript (Nest.js) and Python (FastAPI) following the REST architecture and OpenAPI specification; all documented with Swagger for a correct understanding of the API by all those who can consume it. As database: MongoDB to store information and ElasticSearch for a faster query with cache for projects with a high number of requests to the database.<br/><br/>
      Maintenance and development of new features in an application written in PHP (Laravel 11), performing both backend and frontend tasks, also making requests to external APIs through Guzzle.<br/><br/>
      Maintenance and development of new functionalities in an application written in JavaScript (React).<br/><br/>
      Milestone: creation of Apache Kafka producers and consumers (Azure Event Hubs) to connect 11 microservices through events, using node-rdkafka in Typescript (Nest.js) and fastavro in Python (FastAPI). Also created test suites (unit/e2e) for all services.<br/><br/>
      Main programming languages: Python (typed), JavaScript/Typescript and PHP.<br/>
      Testing tools used: Pytest (Python), Jest (JavaScript/Typescript) and PHPUnit (PHP).`,
    },
    {
      name: "Onestic",
      stack: [
        "Python",
        "Bash",
        "Concourse",
        "GitHub Actions",
        "Docker",
        "Terraform",
        "SaltStack",
        "Promtail",
        "Loki",
        "Grafana",
      ],
      url: "https://onestic.com",
      location: "Valencia (remote)",
      role: "SRE / DevOps",
      dates: "Mar 2020 - Jan 2024",
      desc: "Automation and orchestration with Concourse and GitHub Actions. Dockerisation, testing and centralised logs.",
      extendedDesc: `Facilitate synergies and work between development and systems teams through automation, testing (TDD and BDD) and dockerisation of projects to ensure everyone works efficiently and minimising the appearance of errors. Standardisation of code to ensure its quality and homogeneity. Testing, testing and more testing; the core of it all. Mentoring of newcomers, supervising PRs, teaching the company's philosophy and acting as a guide both during the onboarding process and afterwards.<br/><br/>
      Centralised log viewer of all the company's machines, using the Promtail, Loki and Grafana services, which not only made it possible to monitor the services of the machines without accessing the machine itself, but also to create panels and alerts that can warn through a communication channel if something is detected as not working properly.<br/><br/>
      Tool created in Django with django_rest_framework (api), celery (queue management) and gui (JS, HTML and CSS) to automate and speed up the process of creating machines for clients.<br/><br/>
      Main programming languages: Python ( typed), Bash Scripting and JavaScript/Typescript.<br/>
      Main system tools used: Terraform (HCL) and SaltStack (yaml, jinja).<br/>
      Main orchestration tools: Concourse and GitHub Actions.<br/><br/>
      Configuration and management of services in Linux environments (CentOS and Ubuntu).`,
    },
    {
      name: "Avantio",
      stack: ["MEAN Stack"],
      url: "https://www.avantio.es",
      location: "Paterna",
      role: "Full Stack Developer",
      dates: "Mar 2019 - Feb 2020",
      desc: "Full-stack web development with the MEAN stack.",
      extendedDesc: "Full Stack Developer (MEAN Stack)",
    },
    {
      name: "Churba & Portillo",
      historicalPeriod: "2010",
      url: "https://www.churbayportillo.com/",
      location: "Murcia (remote)",
      role: "Web Developer",
      dates: "Jan 2010 - Jun 2010",
      desc: `Graphic Designer and Web Developer. Maintenance and management of a VPS`,
      extendedDesc: `Graphic Designer and Web Developer. Maintenance and management of a VPS`,
      hideOnPrint: true,
    },
    {
      name: "CP San Luis",
      historicalPeriod: "2008–2009",
      location: "Buñol",
      role: "Teacher",
      dates: "Sep 2008 - Jun 2009",
      desc: "Computer teacher for students of all primary education courses",
      extendedDesc: "Computer teacher for students of all primary education courses",
      hideOnPrint: true,
    },
    {
      name: "Jepsi",
      location: "Castellón (remote)",
      role: "Ops",
      dates: "Aug 2004 - Jan 2007",
      desc: `Customer service, technical troubleshooting and software
        installation in Linux environments`,
      extendedDesc: `Customer service, technical troubleshooting and software
        installation in Linux environments`,
      hideOnPrint: true,
    },
  ],
  me: `
    <p>
      Hi! Everyone knows me as <strong>Javi</strong> and I'm a techie.
      Since I was a kid I've been passionate about computers and generally any
      technological device. Since I started programming as a child I knew I
      wanted to continue doing it for the rest of my life; if I can also turn
      my greatest hobby into my profession it will be a dream come true.
    </p>
    <p>
      In my personal projects I've applied most of the best practices
      recommended in <em>Extreme Programming Explained</em>, by Kent Beck;
      also the knowledge acquired by reading <em>Clean Code</em>, by
      Robert C. Martin and <em>Refactoring</em> by Martin Fowler and Kent Beck.
      I totally share the idea of writing code you can be proud of.
    </p>
    <p>
      I'm a self-taught person, and with my academic background, I feel ready
      to work in a team using current technologies with a focus on good practices.
      My main characteristic is the passion for what I do and the desire to
      learn something new every day.
    </p>
  `,
  education: [
    {
      name: "CIPFP Complejo Educativo de Cheste",
      url: "http://www.fpcheste.com",
      location: "Cheste",
      dates: "2017 - 2019",
      desc: "Higher National Diploma, Multi-platform Applications Development (EQF 5)",
      extendedDesc: "Higher National Diploma, Multi-platform Applications Development (EQF 5)",
    },
  ],
  freelance: [
    {
      name: "josemariatena.es",
      desc: "Static presentation page with contact form",
      languages: ["css3", "html5", "php"],
    },
    {
      name: "profesionaldelapsicologia.es",
      desc: "Website presenting the psychological office and its services",
      languages: ["css3", "html5", "wordpress"],
    },
    {
      name: "numismaticallamas.es",
      desc: "E-commerce selling coins, banknotes and medals",
      languages: ["php", "zencart"],
    },
  ],
  projects: [
    {
      name: "sargantanacode.es",
      desc: "Programming education; now on fjp.es.",
      languages: ["html5", "scss", "rubyonrails"],
    },
    {
      name: "fjp.es",
      url: "https://fjp.es",
      desc: "Open-source personal website and blog.",
      languages: ["astro", "html5", "scss"],
    },
  ],
  volunteering: [
    {
      name: "VOST Euskadi",
      dates: "Feb 2018 - Oct 2018",
      desc: "Backend and frontend applications for emergency management",
      languages: ["angular", "materialdesign", "nodejs"],
    },
  ],
  talks: [
    {
      name: "HTML5: el lenguaje de la web",
      location: "Cheste",
      dates: "14 Dec 2018",
      desc: "Workshop at The Hour of Code",
      extendedDesc: "Workshop at The Hour of Code",
    },
  ],
};
