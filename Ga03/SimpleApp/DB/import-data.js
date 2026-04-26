'use strict';

const { Client } = require('@elastic/elasticsearch');

// ─── Configuration ────────────────────────────────────────────────────────────
const ES_URL = process.env.ELASTICSEARCH_URL || 'http://localhost:9200';
const INDEX = 'book_metadata';

const client = new Client({ node: ES_URL, requestTimeout: 10000 });

// ─── Index Mapping (matching DB/README.md specification) ──────────────────────
const INDEX_SETTINGS = {
  settings: {
    analysis: {
      analyzer: {
        book_content_analyzer: {
          type: 'custom',
          tokenizer: 'standard',
          filter: ['lowercase', 'asciifolding'],
        },
      },
    },
  },
  mappings: {
    properties: {
      title: {
        type: 'text',
        analyzer: 'book_content_analyzer',
        fields: {
          suggest: { type: 'search_as_you_type' },
          keyword: { type: 'keyword' },
        },
      },
      author: {
        type: 'text',
        analyzer: 'book_content_analyzer',
        fields: {
          suggest: { type: 'search_as_you_type' },
          keyword: { type: 'keyword' },
        },
      },
      description: { type: 'text', analyzer: 'book_content_analyzer' },
      categories: { type: 'keyword' },
      isbn: { type: 'keyword' },
      publish_date: { type: 'date' },
      cover_image: { type: 'keyword', index: false },
    },
  },
};

// ─── Main Import Function ─────────────────────────────────────────────────────
async function main() {
  console.log(`\n📡 Connecting to Elasticsearch at ${ES_URL}...`);

  // 1. Health check
  try {
    const health = await client.cluster.health();
    console.log(`✅ Cluster "${health.cluster_name}" is ${health.status}.`);
  } catch (err) {
    console.error('❌ Cannot connect to Elasticsearch. Is it running?');
    console.error(`   URL: ${ES_URL}`);
    console.error(`   Error: ${err.message}`);
    process.exit(1);
  }

  // 2. Delete existing index (if any) for a clean import
  const indexExists = await client.indices.exists({ index: INDEX });
  if (indexExists) {
    console.log(`🗑️  Deleting existing index "${INDEX}"...`);
    await client.indices.delete({ index: INDEX });
  }

  // 3. Create index with mapping
  console.log(`📦 Creating index "${INDEX}" with optimized mapping...`);
  await client.indices.create({ index: INDEX, body: INDEX_SETTINGS });
  console.log('   ✅ Index created successfully.');

  // 4. Load data
  const books = require('./books.json');
  console.log(`📚 Loading ${books.length} books for import...`);

  // 5. Bulk import
  const operations = books.flatMap((doc) => [
    { index: { _index: INDEX } },
    doc,
  ]);

  const bulkResponse = await client.bulk({ refresh: true, operations });

  // 6. Report results
  if (bulkResponse.errors) {
    const erroredDocuments = [];
    bulkResponse.items.forEach((action, i) => {
      const operation = Object.keys(action)[0];
      if (action[operation].error) {
        erroredDocuments.push({
          index: i,
          error: action[operation].error,
        });
      }
    });
    console.error(`⚠️  ${erroredDocuments.length} document(s) failed to import:`);
    erroredDocuments.forEach((doc) => {
      console.error(`   - Document #${doc.index}: ${doc.error.reason}`);
    });
  }

  // 7. Verify count
  const count = await client.count({ index: INDEX });
  console.log(`\n🎉 Import complete! ${count.count} documents indexed in "${INDEX}".`);

  // 8. Quick sample query to verify
  const sample = await client.search({
    index: INDEX,
    body: { query: { match_all: {} }, size: 3 },
  });
  console.log(`\n📖 Sample documents:`);
  sample.hits.hits.forEach((hit) => {
    console.log(`   • "${hit._source.title}" by ${hit._source.author}`);
  });

  console.log('\n✅ All done! The search engine is ready.\n');
}

main().catch((err) => {
  console.error('💥 Fatal error:', err);
  process.exit(1);
});
