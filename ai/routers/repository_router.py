from fastapi import APIRouter, HTTPException

from models.models import RepositoryIngest
from services.progess import update_progress

from services.repositoryIngest import (
    clone_repo,
    scan_file,
    generate_chunks,
    generate_embeddings,
)

repositoryRouter = APIRouter()


@repositoryRouter.post("/load")
async def load(req: RepositoryIngest):
    repo_url = req.repo_url
    repo_id = req.repo_id
    user_id = req.user_id
    job_id = req.job_id

    try:
        # STEP 1: Clone repository
        await update_progress(job_id, 5, "cloning")

        clone_res = await clone_repo(repo_id, user_id, repo_url)

        if not clone_res["success"]:
            raise HTTPException(status_code=500, detail=clone_res["message"])

        root = clone_res["repo_path"]

        # STEP 2: Scan repository files
        await update_progress(job_id, 25, "scanning")

        scan_res = await scan_file(root, repo_id, user_id)

        if not scan_res["success"]:
            raise HTTPException(status_code=400, detail=scan_res["message"])

        documents = scan_res["documents"]

        # STEP 3: Generate chunks
        await update_progress(job_id, 45, "chunking")

        chunk_res = await generate_chunks(documents)

        if not chunk_res["success"]:
            raise HTTPException(status_code=500, detail=chunk_res["message"])

        chunks = chunk_res["chunks"]

        # STEP 4: Generate embeddings and store vectors
        await update_progress(job_id, 70, "embedding")

        embedding_res = await generate_embeddings(user_id, repo_id, chunks)

        if not embedding_res["success"]:
            raise HTTPException(status_code=500, detail=embedding_res["message"])

        await update_progress(job_id, 100, "completed")

        return embedding_res

    except HTTPException:
        await update_progress(job_id, 0, "failed")
        raise

    except Exception as error:
        await update_progress(job_id, 0, "failed")

        raise HTTPException(
            status_code=500, detail="Repository ingestion failed"
        ) from error
