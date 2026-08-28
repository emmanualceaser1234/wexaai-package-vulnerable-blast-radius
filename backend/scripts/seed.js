const neo4j = require('neo4j-driver');
require('dotenv').config();

const URI = process.env.COGNODB_URI || 'bolt+s://localhost:7687';
const USER = process.env.COGNODB_USER || 'neo4j';
const PASSWORD = process.env.COGNODB_PASSWORD || 'password';

const driver = neo4j.driver(URI, neo4j.auth.basic(USER, PASSWORD));

async function seedData() {
  const session = driver.session();
  
  try {
    console.log('Clearing existing graph data...');
    await session.executeWrite(tx => tx.run('MATCH (n) DETACH DELETE n'));

    console.log('Seeding new data...');
    // Create Vulnerabilities
    await session.executeWrite(tx => tx.run(`
      CREATE (v1:Vulnerability {cveId: 'CVE-2024-1234', severity: 'HIGH', description: 'RCE in auth component'})
      CREATE (v2:Vulnerability {cveId: 'CVE-2023-5678', severity: 'CRITICAL', description: 'SQL Injection in parsing module'})
    `));

    // Create Packages and Link to Vulnerabilities
    await session.executeWrite(tx => tx.run(`
      MATCH (v1:Vulnerability {cveId: 'CVE-2024-1234'})
      CREATE (p1:Package {name: 'auth-lib', version: '1.2.0'})-[:HAS_VULNERABILITY]->(v1)
      
      CREATE (p2:Package {name: 'jwt-parser', version: '2.0.1'})
      CREATE (p1)-[:DEPENDS_ON]->(p2)
    `));

    await session.executeWrite(tx => tx.run(`
      MATCH (v2:Vulnerability {cveId: 'CVE-2023-5678'})
      CREATE (p3:Package {name: 'data-parser', version: '3.4.5'})-[:HAS_VULNERABILITY]->(v2)
    `));

    // Create Services and Link to Packages
    await session.executeWrite(tx => tx.run(`
      MATCH (p1:Package {name: 'auth-lib'})
      MATCH (p3:Package {name: 'data-parser'})
      
      CREATE (s1:Service {name: 'User Authentication Service', owner: 'Identity Team'})
      CREATE (s2:Service {name: 'API Gateway', owner: 'Infrastructure Team'})
      CREATE (s3:Service {name: 'Reporting Service', owner: 'Data Team'})
      
      CREATE (s1)-[:DEPENDS_ON]->(p1)
      CREATE (s2)-[:DEPENDS_ON]->(s1)
      CREATE (s3)-[:DEPENDS_ON]->(p3)
      CREATE (s2)-[:DEPENDS_ON]->(s3)
    `));

    console.log('Seeding complete!');
  } catch (error) {
    console.error('Error during seeding:', error);
  } finally {
    await session.close();
    await driver.close();
  }
}

seedData();
