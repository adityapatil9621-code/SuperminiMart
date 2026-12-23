
import {
  parseImportFile,
  createImportPreview,
  commitImport,
} from "./admin-import.service.js";

export async function previewBulkImport(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload an Excel or CSV file.",
      });
    }

    const extension = req.file.originalname
      .toLowerCase()
      .slice(req.file.originalname.lastIndexOf("."));

    const rows = await parseImportFile(req.file.buffer, extension);
    const preview = await createImportPreview(rows);

    return res.json({
      success: true,
      data: preview,
    });
  } catch (error) {
    next(error);
  }
}

export async function commitBulkImport(req, res, next) {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({
        success: false,
        message: "Import token is required.",
      });
    }

    const result = await commitImport(token);

    return res.json({
      success: true,
      message: "Bulk import completed.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
