// Original practice activities. Each tuple is [skill, exercise, learning resource].
export const paths = [
  {
    name:"Frontend Developer", description:"Build accessible, responsive websites with React.",
    project:"Build a searchable job board. Add a mobile layout, keyboard navigation and an empty state for searches.",
    steps:[
      ["Web foundations",["HTML","Structure a vacancy with a heading, list and application form.","https://developer.mozilla.org/en-US/docs/Web/HTML"],["CSS","Lay out job cards using Grid, then adapt them for narrow screens.","https://developer.mozilla.org/en-US/docs/Web/CSS"],["Git","Commit your work on a branch and merge it after review.","https://git-scm.com/book/en/v2"]],
      ["JavaScript essentials",["JavaScript","Filter an array of vacancies by location and title.","https://javascript.info/"],["DOM & events","Update the visible list as someone types in a search box.","https://javascript.info/document"],["Web APIs","Fetch job data and handle a failed request.","https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API"]],
      ["Building interfaces",["React","Split a search page into reusable components and manage filter state.","https://react.dev/learn"],["Accessibility","Test the full application process with just the keyboard.","https://www.w3.org/WAI/fundamentals/accessibility-intro/"],["TypeScript","Define a job type with optional fields and type your filters.","https://www.typescriptlang.org/docs/"]],
      ["Testing & delivery",["UI testing","Check a search flow with a browser test.","https://playwright.dev/docs/intro"],["Performance","Measure the largest visible element and reduce its load time.","https://web.dev/learn/performance/"],["Deployment","Publish a production build and check direct page links.","https://vite.dev/guide/static-deploy.html"]]
    ]
  },
  {
    name:"DevOps Engineer",description:"Take an application from a local build to a monitored service.",
    project:"Containerize a small web service, automate the build and add a health check and a rollback guide.",
    steps:[
      ["Systems",["Linux","Inspect file permissions and running processes.","https://linuxcommand.org/"],["Networking","Trace a request from DNS lookup to HTTP response.","https://developer.mozilla.org/en-US/docs/Web/HTTP"],["Git","Tag a release and compare it with the previous one.","https://git-scm.com/book/en/v2"]],
      ["Automation",["Bash","Write a repeatable build script that stops on failure.","https://www.gnu.org/software/bash/manual/"],["Docker","Package a service into an image and run it locally.","https://docs.docker.com/get-started/"],["Compose","Run frontend and backend services on one network.","https://docs.docker.com/compose/"]],
      ["Delivery",["CI/CD","Design a test, build and deploy pipeline.","https://docs.github.com/en/actions"],["GitHub Actions","Run tests on a pull request.","https://docs.github.com/en/actions"],["Terraform","Describe a local container as infrastructure.","https://developer.hashicorp.com/terraform/tutorials"]],
      ["Operations",["Kubernetes","Roll out an update to a local deployment.","https://kubernetes.io/docs/tutorials/"],["Prometheus","Collect request counts and durations.","https://prometheus.io/docs/introduction/overview/"],["Grafana","Create a service health dashboard.","https://grafana.com/docs/"]]
    ]
  },
  {
    name:"Data Analyst",description:"Turn messy records into evidence for decisions.",
    project:"Analyse public vacancy data. Compare skills by city, plot stipend ranges and explain which records were missing.",
    steps:[
      ["Data foundations",["Excel","Clean dates and summarize records in a pivot table.","https://support.microsoft.com/excel"],["Statistics","Compare mean and median for skewed data.","https://www.khanacademy.org/math/statistics-probability"],["Data quality","Identify duplicate rows and document missing fields.","https://pandas.pydata.org/docs/user_guide/missing_data.html"]],
      ["Data queries",["SQL","Count roles in each location.","https://www.postgresql.org/docs/current/tutorial.html"],["Joins","Match companies with vacancies without losing unmatched rows.","https://www.postgresql.org/docs/current/tutorial-join.html"],["Aggregation","Group results by month and compare trends.","https://www.postgresql.org/docs/current/tutorial-agg.html"]],
      ["Analysis",["Python","Read a CSV and count category values.","https://docs.python.org/3/tutorial/"],["Pandas","Clean a table and pivot results by region.","https://pandas.pydata.org/docs/"],["Jupyter","Build a notebook that runs from top to bottom.","https://jupyter.org/try"]],
      ["Reporting",["Matplotlib","Plot salaries with units and readable labels.","https://matplotlib.org/stable/tutorials/"],["Power BI","Build a report with a location filter.","https://learn.microsoft.com/en-us/power-bi/"],["Tableau","Publish a chart using public data.","https://help.tableau.com/"]]
    ]
  },
  {
    name:"Machine Learning",description:"Train, evaluate and explain your first predictive model.",
    project:"Build a prediction model on an open dataset. Compare it with a simple baseline and document where it fails.",
    steps:[
      ["Foundations",["Python","Write a function to normalize numeric data.","https://docs.python.org/3/tutorial/"],["Linear algebra","Multiply a feature matrix by a weight vector.","https://www.khanacademy.org/math/linear-algebra"],["Statistics","Inspect distributions and outliers.","https://www.khanacademy.org/math/statistics-probability"]],
      ["Preparing data",["NumPy","Transform a numeric array using vector operations.","https://numpy.org/doc/stable/"],["Pandas","Summarize missing and duplicate observations.","https://pandas.pydata.org/docs/"],["Preprocessing","Fit a scaler only on the training split.","https://scikit-learn.org/stable/modules/preprocessing.html"]],
      ["Training models",["Regression","Predict a continuous value and compare mean errors.","https://scikit-learn.org/stable/modules/linear_model.html"],["Classification","Train a classifier and inspect its confusion matrix.","https://scikit-learn.org/stable/supervised_learning.html"],["Scikit-learn","Package preprocessing and prediction in a pipeline.","https://scikit-learn.org/stable/"]],
      ["Evaluation & release",["Validation","Compare models using multiple folds.","https://scikit-learn.org/stable/modules/cross_validation.html"],["Metrics","Select a metric that captures the cost of errors.","https://scikit-learn.org/stable/modules/model_evaluation.html"],["FastAPI","Serve predictions through a typed API.","https://fastapi.tiangolo.com/tutorial/"]]
    ]
  }
];
