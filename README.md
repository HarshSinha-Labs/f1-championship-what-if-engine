# F1 Championship What-If Engine

A small scenario engine that rescales fixed race classifications under alternative points schedules. It is designed to answer a narrow arithmetic question while keeping sporting behavior fixed.

## What the code does

- Collects race and Sprint classifications from the Jolpica-F1 API.
- Applies alternative Grand Prix point schedules while holding observed classifications constant.
- Reconciles awarded points and builds driver/team standings, SQL views, and a local workbook/dashboard.

This is a deterministic rescore, not a behavioral counterfactual: it does not estimate how teams or drivers would have raced under a different points schedule.

## Run locally

```powershell
python -m pip install -r requirements.txt
python src\build_project.py
```

The collection step requires network access. Source data, generated tables, database, workbook, and dashboard are excluded from this public repository by default. Review source terms before redistributing them.

## License and data

MIT applies to original project code and documentation only. Third-party data and generated outputs are excluded; see [license scope](LICENSE_SCOPE.md) and the [publication review](GITHUB_PUBLICATION_REVIEW.md).

## Live interactive dashboard

Open the [interactive dashboard](https://vibe-coder-harsh.github.io/f1-championship-what-if-engine/) in a browser. The dashboard includes a visible **Data credits** link with source notes and usage limits.

