# This is guide to help server connect to DB

# Dataset: Book metadata


📔 Book Metadata Search Engine - Database & Elasticsearch Setup
Tài liệu này hướng dẫn cách thiết lập, cấu hình Mapping và các truy vấn (Queries) quan trọng cho hệ thống tìm kiếm sách sử dụng Elasticsearch.

🏗 1. Cấu trúc dữ liệu (Mapping)
Đây là bước quan trọng nhất để tối ưu Full-text Search. Chúng ta sẽ sử dụng multi-fields để vừa có thể tìm kiếm toàn văn (FTS), vừa có thể gợi ý (Type-ahead).

Index Name: book_metadata

Cấu hình Mapping mẫu (JSON):
JSON
PUT /book_metadata
{
  "settings": {
    "analysis": {
      "analyzer": {
        "vi_analyzer": {
          "type": "icu_analyzer" 
        }
      }
    }
  },
  "mappings": {
    "properties": {
      "title": {
        "type": "text",
        "analyzer": "vi_analyzer",
        "fields": {
          "suggest": {
            "type": "search_as_you_type"
          },
          "keyword": {
            "type": "keyword"
          }
        }
      },
      "author": {
        "type": "text",
        "fields": {
          "keyword": { "type": "keyword" }
        }
      },
      "description": {
        "type": "text",
        "analyzer": "vi_analyzer"
      },
      "categories": {
        "type": "keyword"
      },
      "isbn": {
        "type": "keyword"
      },
      "publish_date": {
        "type": "date"
      },
      "cover_image": {
        "type": "keyword",
        "index": false 
      }
    }
  }
}
🔍 2. Các Query cần thiết cho Backend
Backend cần triển khai các câu truy vấn sau đây để tối ưu trải nghiệm người dùng:

2.1. Tìm kiếm Full-text (Kết hợp Title và Description)
Truy vấn này tìm kiếm từ khóa trên cả tiêu đề và mô tả, có hỗ trợ Highlighting.

JSON
GET /book_metadata/_search
{
  "query": {
    "multi_match": {
      "query": "Chiến tranh thế giới",
      "fields": ["title^3", "description"],
      "fuzziness": "AUTO"
    }
  },
  "highlight": {
    "fields": {
      "title": {},
      "description": {}
    },
    "pre_tags": ["<mark>"],
    "post_tags": ["</mark>"]
  }
}
(Lưu ý: title^3 giúp ưu tiên kết quả có từ khóa nằm ở tiêu đề hơn là ở mô tả).

2.2. Tính năng Type-ahead (Autocomplete)
Sử dụng trường title.suggest đã cấu hình ở trên để gợi ý khi người dùng đang gõ.

JSON
GET /book_metadata/_search
{
  "query": {
    "multi_match": {
      "query": "khoa ho",
      "type": "bool_prefix",
      "fields": [
        "title.suggest",
        "title.suggest._2gram",
        "title.suggest._3gram"
      ]
    }
  }
}
2.3. Chế độ Tối ưu hóa (No Cache)
Theo yêu cầu bài tập, để đo hiệu năng thực tế, Backend cần thêm tham số request_cache=false vào URL hoặc header khi gửi request đến Elasticsearch.

🚀 3. Hướng dẫn kết nối cho Backend
Backend (nằm ở folder khác) cần lưu ý các thông số sau để kết nối thành công:

Host: http://localhost:9200 (Mặc định của Elasticsearch).

Thư viện khuyến nghị:

Node.js: @elastic/elasticsearch

Python: elasticsearch

Lưu ý về CORS: Nếu Frontend gọi trực tiếp Backend, hãy đảm bảo Backend đã cấu hình CORS cho phép origin của Web UI.

🛠 4. Quy trình triển khai (Dành cho Member Data)
Khởi động ES: Chạy Elasticsearch qua Docker hoặc cài đặt cục bộ.

Khởi tạo Index: Chạy lệnh PUT /book_metadata với Mapping ở mục 1.

Import dữ liệu: * Chuẩn bị file books.json.

Sử dụng script bulk_import.py hoặc bulk_import.js để đẩy dữ liệu vào ES.

Kiểm tra: Truy cập http://localhost:9200/book_metadata/_count để đảm bảo số lượng bản ghi đã khớp.

📝 5. Danh sách tính năng Demo
[x] Search as you type: Gợi ý tên sách ngay khi gõ.

[x] Fuzzy Search: Tìm đúng sách kể cả khi gõ sai tên tác giả.

[x] Highlighting: Tô đậm từ khóa trong phần mô tả sách.

[x] No-Cache Benchmark: Hiển thị thời gian took của ES trên giao diện.