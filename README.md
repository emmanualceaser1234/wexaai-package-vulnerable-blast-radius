# Vulnerability Blast Radius Explorer

Vulnerability Blast Radius Explorer is a full-stack application built to visualize the impact of security vulnerabilities (CVEs) across a complex microservices architecture. It uses a graph database (CognoDB/Neo4j) to map the relationships between Services, Packages, and Vulnerabilities.

## 🎥 Demo & Screenshots

*[Placeholder: Add your hosted demo link here]*
*[Placeholder: Add your screen recording link here]*

### Screenshots
*[Placeholder: Add a screenshot of the main UI here]*
*[Placeholder: Add a screenshot of the graph expanded here]*

---

## 🧠 Why a Graph Database?

When dealing with deep dependency chains (e.g., Service A depends on Service B, which depends on Package C, which has Vulnerability D), relational databases struggle.

### SQL vs. Cypher (Graph)

**In SQL (Relational DB):**
Finding a multi-hop path requires complex, recursive Common Table Expressions (CTEs) or multiple nested `JOIN`s. This becomes exponentially slower and harder to read as the depth increases.

```sql
-- An example of recursive CTE just to find dependencies, which gets very complex
WITH RECURSIVE deps AS (
  SELECT service_id, package_id FROM dependencies
  UNION
  SELECT d.service_id, p.package_id FROM dependencies d
  JOIN deps on deps.package_id = d.service_id
) ...
```

**In Cypher (Graph DB):**
Graph databases are designed for traversing connections. Finding a blast radius up to 5 hops deep is native, fast, and incredibly readable. It naturally handles variable-length paths that relational databases find awkward.

---

## 📊 Schema Diagram

```mermaid
graph TD
    S(Service)
    P(Package)
    V(Vulnerability)
    
    S -- "[:DEPENDS_ON]" --> S
    S -- "[:DEPENDS_ON]" --> P
    P -- "[:DEPENDS_ON]" --> P
    P -- "[:HAS_VULNERABILITY]" --> V

    classDef service fill:#3b82f6,color:white,stroke:#2563eb
    classDef package fill:#f97316,color:white,stroke:#ea580c
    classDef vuln fill:#ef4444,color:white,stroke:#dc2626
    
    class S service
    class P package
    class V vuln
```

---

## 🔍 Main Queries Explained

The core power of this application comes from multi-hop traversal queries. We use parameterised queries (e.g., `$q`) via the official Neo4j driver to prevent injection.

**1. Vulnerability Blast Radius (Multi-hop)**
Finds all services that depend (directly or indirectly, up to 5 hops away) on a package containing a specific CVE.
```cypher
MATCH path = (v:Vulnerability {cveId: $q})<-[:HAS_VULNERABILITY]-(p:Package)<-[:DEPENDS_ON*0..5]-(s:Service) 
RETURN path
```

**2. Service Dependency Tree (Multi-hop)**
Maps out everything a specific service relies on, up to 5 hops deep.
```cypher
MATCH path = (s:Service {name: $q})-[*1..5]->(m) 
RETURN path
```

**3. Interactive Node Expansion**
When a user clicks a node in the UI, we dynamically fetch its immediate (1-hop) neighbors to organically grow the graph.
```cypher
MATCH path = (n)-[r]-(m) WHERE id(n) = toInteger($nodeId) 
RETURN path
```

---

## 🚀 Setup Instructions

### Prerequisites
- Node.js (v18+)
- Docker (optional, for containerized running)

### 1. Create a CognoDB Instance
1. Go to [console.cognodb.com](https://console.cognodb.com/signup) and create a free account.
2. Provision a free (c0) instance.
3. Save the connection URI and the generated password.

### 2. Database Configuration
In the `backend/` directory, create a `.env` file (this is gitignored) and add your credentials:
```env
PORT=3000
COGNODB_URI=bolt+s://<your-instance-id>.databases.cognodb.cloud
COGNODB_USER=cognodb
COGNODB_PASSWORD=<your-saved-password>
```

### 3. Run with Docker (Recommended)
You can spin up the entire application (Backend API + Production Nginx Frontend) with one command from the root directory:
```bash
docker-compose up --build
```
The app will be available at `http://localhost:8080`.

### 4. Run Locally (Manual)

**Install Dependencies:**
```bash
cd backend && npm install
cd ../frontend && npm install
```

**Seed the Database:**
Populate the database with sample microservices, packages, and vulnerabilities:
```bash
cd backend && npm run seed
```

**Start the Servers:**
```bash
# Terminal 1: Backend
cd backend && npm start

# Terminal 2: Frontend
cd frontend && npm run dev
```
The app will be available at `http://localhost:5173`.
