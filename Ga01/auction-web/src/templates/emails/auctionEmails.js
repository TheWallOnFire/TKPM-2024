// src/templates/emails/auctionEmails.js

export function winnerEmail({ winnerName, productName, currentPrice, productUrl }) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">🎉 You Won!</h1>
      </div>
      <div style="background-color: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px;">
        <p>Dear <strong>${winnerName}</strong>,</p>
        <p>Congratulations! You are the winning bidder for the following item:</p>
        <div style="background-color: white; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #667eea;">
          <h3 style="margin: 0 0 10px 0; color: #333;">${productName}</h3>
          <p style="font-size: 24px; color: #667eea; margin: 10px 0 0 0; font-weight: bold;">
            ${new Intl.NumberFormat('en-US').format(currentPrice)} VND
          </p>
        </div>
        <p>Please log in to your account and complete the payment process as soon as possible.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${productUrl}" style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; font-weight: bold;">
            Complete Payment
          </a>
        </div>
      </div>
      <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
      <p style="color: #888; font-size: 12px; text-align: center;">This is an automated message from Online Auction.</p>
    </div>
  `;
}

export function sellerWithWinnerEmail({ sellerName, productName, winnerName, currentPrice, productUrl }) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(135deg, #72AEC8 0%, #5a9ab8 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">Auction Ended</h1>
      </div>
      <div style="background-color: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px;">
        <p>Dear <strong>${sellerName}</strong>,</p>
        <p>Your auction has ended with a winner!</p>
        <div style="background-color: white; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #72AEC8;">
          <h3 style="margin: 0 0 10px 0; color: #333;">${productName}</h3>
          <p style="margin: 5px 0;"><strong>Winner:</strong> ${winnerName}</p>
          <p style="font-size: 24px; color: #72AEC8; margin: 10px 0 0 0; font-weight: bold;">
            ${new Intl.NumberFormat('en-US').format(currentPrice)} VND
          </p>
        </div>
        <p>The winner has been notified to complete payment. You will receive another notification once payment is confirmed.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${productUrl}" style="display: inline-block; background: linear-gradient(135deg, #72AEC8 0%, #5a9ab8 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; font-weight: bold;">
            View Product
          </a>
        </div>
      </div>
      <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
      <p style="color: #888; font-size: 12px; text-align: center;">This is an automated message from Online Auction. Please do not reply to this email.</p>
    </div>
  `;
}

export function sellerNoBiddersEmail({ sellerName, productName, baseUrl }) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(135deg, #6c757d 0%, #495057 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">Auction Ended</h1>
      </div>
      <div style="background-color: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px;">
        <p>Dear <strong>${sellerName}</strong>,</p>
        <p>Unfortunately, your auction has ended without any bidders.</p>
        <div style="background-color: white; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #6c757d;">
          <h3 style="margin: 0 0 10px 0; color: #333;">${productName}</h3>
          <p style="color: #6c757d; margin: 0;">No bids received</p>
        </div>
        <p>You can relist this product or create a new auction with adjusted pricing.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${baseUrl}/seller/add" style="display: inline-block; background: linear-gradient(135deg, #72AEC8 0%, #5a9ab8 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; font-weight: bold;">
            Create New Auction
          </a>
        </div>
      </div>
      <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
      <p style="color: #888; font-size: 12px; text-align: center;">This is an automated message from Online Auction. Please do not reply to this email.</p>
    </div>
  `;
}