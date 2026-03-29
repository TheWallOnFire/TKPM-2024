import fs from 'fs';
const file = 'd:/dev/workspace/Visual Studio Code/SoftwareDesign/auction-web-d/TKPM-2024/Ga01/auction-web/src/routes/product.route.js';
let content = fs.readFileSync(file, 'utf8');

const startIdx = content.indexOf('// ROUTE 3: ĐẶT GIÁ (POST)');
const endIdx = content.indexOf('// ROUTE: POST COMMENT');

if (startIdx > -1 && endIdx > -1) {
  const newRoute = `// ROUTE 3: ĐẶT GIÁ (POST) - Server-side rendering with automatic bidding
router.post('/bid', isAuthenticated, async (req, res) => {
  const userId = req.session.authUser.id;
  const productId = parseInt(req.body.productId);
  const bidAmount = parseFloat(req.body.bidAmount.replace(/,/g, ''));

  try {
    const result = await BiddingService.placeBid(userId, productId, bidAmount);
    
    // Send email async (fire and forget)
    const productUrl = \`\${req.protocol}://\${req.get('host')}/products/detail?id=\${productId}\`;
    NotificationService.sendBidNotifications(result, productUrl).catch(console.error);

    req.session.success_message = NotificationService.buildBidMessage(result);
    res.redirect(\`/products/detail?id=\${productId}\`);
  } catch (error) {
    console.error('Bid error:', error);
    req.session.error_message = error.message || 'An error occurred while placing bid. Please try again.';
    res.redirect(\`/products/detail?id=\${productId}\`);
  }
});

`;

  let updated = content.substring(0, startIdx) + newRoute + content.substring(endIdx);
  
  // Also add imports at the top
  const routerIdx = updated.indexOf('const router = express.Router();');
  const newImports = `import * as BiddingService from '../services/BiddingService.js';\nimport * as NotificationService from '../services/NotificationService.js';\n`;
  updated = updated.substring(0, routerIdx) + newImports + updated.substring(routerIdx);

  fs.writeFileSync(file, updated);
  console.log('REPLACED D1 LOGIC');
} else {
  console.log('INDICES NOT FOUND');
}
